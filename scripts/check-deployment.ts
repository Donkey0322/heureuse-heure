/**
 * Checks a deployed website and API by opening a room and joining it.
 * Usage: pnpm check:deployment <website URL> <API URL> [--commit <SHA>] [--limits]
 *
 * --commit first waits until both run that commit, for up to 15 minutes.
 * --limits also tries to evade the PIN limit with forged headers. Afterwards
 * your own address cannot join rooms for a minute.
 */
import { randomBytes } from "node:crypto";
import { parseArgs } from "node:util";
import { io } from "socket.io-client";

import type { CommandResult } from "../src/types/protocol.ts";
import type { CreatedRoom, RoomSnapshot } from "../src/types/room.ts";

const {
  positionals: [webUrl, apiUrl],
  values: { commit, limits },
} = parseArgs({
  allowPositionals: true,
  options: { commit: { type: "string" }, limits: { type: "boolean" } },
});
if (!webUrl || !apiUrl) {
  console.error(
    "Usage: pnpm check:deployment <website URL> <API URL> [--commit <SHA>] [--limits]"
  );
  process.exit(1);
}
const web = new URL(webUrl).origin;
const api = new URL(apiUrl).origin;
const token = () => randomBytes(32).toString("base64url");

function ensure(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function step(name: string, work: () => Promise<string | void>) {
  try {
    const note = await work();
    console.log(`ok    ${name}${note ? ` (${note})` : ""}`);
  } catch (error) {
    console.log(
      `FAIL  ${name}: ${error instanceof Error ? error.message : String(error)}`
    );
    process.exitCode = 1;
  }
}

const post = (
  path: string,
  body: object,
  headers: Record<string, string> = {}
) =>
  fetch(api + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: web, ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });

if (commit !== undefined) {
  await step("Both run the expected commit", async () => {
    const read = (url: string) =>
      fetch(url, { signal: AbortSignal.timeout(20_000) })
        .then((response) => (response.ok ? response.text() : ""))
        .catch(() => "");
    const giveUpAt = Date.now() + 15 * 60_000;
    for (;;) {
      const [marker, health] = await Promise.all([
        read(`${web}/deployment.txt`),
        read(`${api}/api/health`),
      ]);
      const behind = [
        marker.trim() !== commit && "website",
        !health.includes(`"commit":"${commit}"`) && "API",
      ].filter(Boolean);
      if (behind.length === 0) return;
      ensure(
        Date.now() < giveUpAt,
        `the ${behind.join(" and the ")} did not deploy ${commit}. Check the build, or start again if the branch has newer commits`
      );
      await new Promise((resolve) => setTimeout(resolve, 10_000));
    }
  });
  if (process.exitCode) process.exit();
}

await step("API answers", async () => {
  const startedAt = Date.now();
  while (Date.now() - startedAt < 120_000) {
    // A sleeping free server takes about a minute to start.
    const response = await fetch(`${api}/api/health`).catch(() => undefined);
    if (response?.ok) {
      const { sync } = (await response.json()) as { sync: string };
      return `after ${Math.round((Date.now() - startedAt) / 1000)} s, sync ${sync}`;
    }
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  throw new Error("no healthy answer within two minutes");
});

await step("Website serves join links and knows the API", async () => {
  const page = await fetch(`${web}/r/123456`);
  const html = await page.text();
  ensure(page.ok && html.includes('id="root"'), `status ${page.status}`);
  const script = /src="(\/assets\/[^"]+\.js)"/.exec(html)?.[1];
  ensure(script, "found no production script. Is the page behind a login?");
  const code = await (await fetch(web + script)).text();
  ensure(
    code.includes(api),
    `the website does not contain ${api}. Set VITE_API_URL and deploy it again`
  );
  const policy = page.headers.get("content-security-policy") ?? "";
  ensure(
    [api, api.replace("http", "ws")].every((origin) =>
      policy.split(/[ ;]+/).includes(origin)
    ),
    `the website's Content-Security-Policy does not allow ${api}. Add it to vercel.json`
  );
});

await step("API accepts this website", async () => {
  const response = await fetch(`${api}/api/rooms`, {
    method: "OPTIONS",
    headers: { Origin: web, "Access-Control-Request-Method": "POST" },
  });
  const allowed = response.headers.get("access-control-allow-origin");
  ensure(allowed === web, `CLIENT_ORIGIN does not include ${web}`);
});

await step("A room opens, a guest joins and live updates arrive", async () => {
  const hostToken = token();
  const created = await post("/api/rooms", { gameId: "fishbowl", hostToken });
  ensure(created.ok, `opening a room failed with ${created.status}`);
  const room = (await created.json()) as CreatedRoom;

  const socket = io(api, {
    transports: ["websocket"],
    auth: { token: hostToken },
    extraHeaders: { Origin: web },
    reconnection: false,
  });
  try {
    let latest: RoomSnapshot | undefined;
    socket.on("snapshot", (next: RoomSnapshot) => (latest = next));
    const until = async (condition: () => boolean, what: string) => {
      const giveUpAt = Date.now() + 10_000;
      while (!condition()) {
        ensure(Date.now() < giveUpAt, `${what} did not arrive`);
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
    };
    await until(() => latest !== undefined, "the first update");
    const joined = await post("/api/rooms/join", {
      pin: room.pin,
      nickname: "Check",
      token: token(),
    });
    ensure(joined.ok, `joining failed with ${joined.status}`);
    await until(() => latest!.participants.length === 2, "the guest's arrival");

    const times: number[] = [];
    for (let version = 1; version <= 10; version++) {
      const sentAt = performance.now();
      const result = (await socket.timeout(10_000).emitWithAck("command", {
        v: 2,
        requestId: token(),
        roomId: room.roomId,
        matchId: room.matchId,
        command: {
          type: "fishbowl.configure",
          expectedVersion: version,
          settings: {},
        },
      })) as CommandResult;
      ensure(result.status === "accepted", JSON.stringify(result));
      times.push(performance.now() - sentAt);
    }
    times.sort((a, b) => a - b);
    return `commands take ${Math.round(times[5]!)} ms, slowest ${Math.round(times[9]!)} ms`;
  } finally {
    socket.disconnect();
  }
});

if (limits) {
  /** Sends wrong PINs until one is refused, each with new forged addresses. */
  const guessPins = async (headerNames: string[]) => {
    const statuses = new Set<number>();
    for (let round = 0; round < 4 && !statuses.has(429); round++) {
      const responses = await Promise.all(
        Array.from({ length: 20 }, () => {
          const forged = Array.from(randomBytes(4)).join(".");
          return post(
            "/api/rooms/join",
            // A real room has this PIN only by a one in a million chance.
            { pin: "000000", nickname: "Check", token: token() },
            Object.fromEntries(headerNames.map((name) => [name, forged]))
          );
        })
      );
      for (const { status } of responses) statuses.add(status);
    }
    return statuses;
  };

  await step("Forged addresses do not evade the PIN limit", async () => {
    const others = ["X-Forwarded-For", "X-Real-IP", "True-Client-IP"];
    // Cloudflare refuses this one with 403, so it never reaches the API.
    const cloudflare = await guessPins(["CF-Connecting-IP"]);
    ensure(
      cloudflare.has(429) || !cloudflare.has(404),
      "80 wrong PINs with a forged CF-Connecting-IP were let through. Change CLIENT_IP_HEADER"
    );
    const rest = await guessPins(others);
    ensure(
      rest.has(429),
      `80 wrong PINs with a forged ${others.join(", ")} were let through (${[...rest].join(", ")}). Change CLIENT_IP_HEADER`
    );
    return "now join a room from a phone on mobile data. If that is refused too, everyone shares one address";
  });
}
