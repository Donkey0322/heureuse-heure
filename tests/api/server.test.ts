import { once } from "node:events";
import net from "node:net";
import { afterAll, afterEach, beforeAll, expect, it } from "vitest";

import type { Snapshot } from "./device.ts";
import type { CreatedRoom } from "@/types/room.ts";

import { transaction } from "@/api/db/database.ts";
import { joinRoom } from "@/api/index.ts";
import { startServer } from "@/api/server.ts";
import { notifyRoom } from "@/api/services/outbox.ts";

import { Device } from "./device.ts";
import { createTestDatabase, newToken, Room } from "./harness.ts";

let test: Awaited<ReturnType<typeof createTestDatabase>>;
let server: Awaited<ReturnType<typeof startServer>>;
const devices: Device[] = [];
const connect = (token: unknown) => {
  const device = new Device(server.port, token);
  devices.push(device);
  return device;
};

beforeAll(async () => {
  test = await createTestDatabase();
  server = await startServer(test.database, {
    port: 0,
    clientIpHeader: "X-Forwarded-For",
    clientOrigins: ["https://play.example", "https://test.example"],
  });
});
afterEach(() => devices.splice(0).forEach(({ socket }) => socket.disconnect()));
afterAll(async () => {
  await server?.close();
  await test?.drop();
});

async function post(path: string, body: unknown, address = newToken()) {
  const response = await fetch(`http://localhost:${server.port}${path}`, {
    method: "POST",
    headers: { "X-Forwarded-For": address },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

const countGuests = ({ participants }: Snapshot) =>
  participants.filter(({ role }) => role === "player").length;

async function openRoom(settings: object = {}) {
  const hostToken = newToken();
  const { status, body } = await post("/api/rooms", {
    gameId: "fishbowl",
    settings,
    hostToken,
  });
  expect(status).toBe(200);
  return { room: body as CreatedRoom, host: connect(hostToken) };
}

async function join(pin: string, nickname: string) {
  const token = newToken();
  const result = await post("/api/rooms/join", { pin, nickname, token });
  expect(result.status).toBe(200);
  return { token, device: connect(token) };
}

it("shows the host each guest who joins, without a reload", async () => {
  const { room, host } = await openRoom({ maxPrompts: 3 });
  await host.until((snapshot) => countGuests(snapshot) === 0);
  expect(host.latest).toMatchObject({
    pin: room.pin,
    gameId: "fishbowl",
    me: { role: "host" },
    view: { phase: "LOBBY", settings: { maxPrompts: 3, turnSeconds: 45 } },
  });

  const first = await join(room.pin, "小明");
  await host.until((snapshot) => countGuests(snapshot) === 1);
  await join(room.pin, "小華");
  await Promise.all(
    [host, first.device].map((device) =>
      device.until((snapshot) => countGuests(snapshot) === 2)
    )
  );
  expect(first.device.latest).toMatchObject({ me: { role: "player" } });
  expect(host.latest!.participants.map(({ nickname }) => nickname)).toEqual([
    null,
    "小明",
    "小華",
  ]);
});

it("sends changed settings to every device", async () => {
  const { room, host } = await openRoom();
  const guest = await join(room.pin, "小明");
  await guest.device.until(() => true);
  const configure = (settings: object) => ({
    type: "fishbowl.configure",
    expectedVersion: 1,
    settings,
  });

  expect(
    await guest.device.command(room, configure({ maxPrompts: 2 }))
  ).toMatchObject({ code: "FORBIDDEN" });
  expect(await host.command(room, configure({ maxPrompts: 99 }))).toMatchObject(
    {
      code: "INVALID_COMMAND",
    }
  );
  expect(await host.command(room, configure({ maxPrompts: 2 }))).toMatchObject({
    status: "accepted",
  });
  await guest.device.until(({ view }) => view.settings.maxPrompts === 2);
});

it("restores a guest who reconnects, as the same person", async () => {
  const { room, host } = await openRoom();
  const { token, device } = await join(room.pin, "小明");
  await device.until(() => true);
  device.socket.disconnect();
  await join(room.pin, "小華");

  const again = connect(token);
  await again.until((snapshot) => countGuests(snapshot) === 2);
  expect(again.latest!.me).toEqual(device.latest!.me);
  await host.until((snapshot) => countGuests(snapshot) === 2);
});

it("delivers a change that this process was never told about", async () => {
  const { room, host } = await openRoom();
  await host.until(() => true);
  // As if another process had saved it, or this one stopped before sending.
  await joinRoom(test.database, {
    pin: room.pin,
    nickname: "小明",
    token: newToken(),
  });
  await host.until((snapshot) => countGuests(snapshot) === 1);
});

it("updates several rooms that changed at the same moment", async () => {
  const rooms = await Promise.all([openRoom(), openRoom(), openRoom()]);
  await Promise.all(rooms.map(({ host }) => host.until(() => true)));
  await transaction(test.database, async (client) => {
    for (const { room } of rooms) {
      await client.query(
        "UPDATE participant SET nickname = '新' WHERE room_id = $1",
        [room.roomId]
      );
      await notifyRoom(client, room.roomId, test.time.now);
    }
  });
  await Promise.all(
    rooms.map(({ host }) =>
      host.until(({ participants }) => participants[0]!.nickname === "新")
    )
  );
});

it.each([
  ["an unknown game", { gameId: "chess" }, 404, "GAME_UNAVAILABLE"],
  [
    "a listed but unfinished game",
    { gameId: "picture-quiz" },
    404,
    "GAME_UNAVAILABLE",
  ],
  [
    "settings out of range",
    { settings: { turnSeconds: 5 } },
    400,
    "INVALID_SETTINGS",
  ],
  ["unknown settings", { settings: { teams: 9 } }, 400, "INVALID_SETTINGS"],
  ["a guessable token", { hostToken: "1234" }, 400, "INVALID_COMMAND"],
])("refuses to open a room with %s", async (_, fields, status, code) => {
  const request = { gameId: "fishbowl", hostToken: newToken(), ...fields };
  expect(await post("/api/rooms", request)).toMatchObject({
    status,
    body: { code },
  });
});

it("rejects malformed, oversized and misplaced requests", async () => {
  expect((await post("/api/rooms", "{")).status).toBe(400);
  expect((await post("/api/rooms", "x".repeat(20_000))).status).toBe(400);
  expect((await post("/api/nothing", {})).status).toBe(404);
});

it("keeps running when the database closes its connections", async () => {
  const { room, host } = await openRoom();
  await host.until((snapshot) => countGuests(snapshot) === 0);
  const closed = await test.database.pool.query(
    `SELECT pg_terminate_backend(pid) FROM pg_stat_activity
     WHERE datname = current_database() AND pid <> pg_backend_pid()`
  );
  expect(closed.rowCount).toBeGreaterThan(0);

  // Also while a transaction holds the connection without a running query.
  await expect(
    transaction(test.database, async (client) => {
      const { rows } = await client.query<{ pid: number }>(
        "SELECT pg_backend_pid() AS pid"
      );
      await test.database.pool.query("SELECT pg_terminate_backend($1)", [
        rows[0]!.pid,
      ]);
      await new Promise((resolve) => setTimeout(resolve, 100));
      await client.query("SELECT 1");
    })
  ).rejects.toThrow();

  await join(room.pin, "小明");
  await host.until((snapshot) => countGuests(snapshot) === 1);
});

it("lets only the listed websites read its answers", async () => {
  const allowed = async (origin: string, method: string) => {
    const response = await fetch(
      `http://localhost:${server.port}/api/rooms/join`,
      {
        method,
        headers: { Origin: origin },
        body: method === "POST" ? "{}" : null,
      }
    );
    return response.headers.get("access-control-allow-origin");
  };
  for (const method of ["OPTIONS", "POST"]) {
    expect(await allowed("https://test.example", method)).toBe(
      "https://test.example"
    );
    expect(await allowed("https://evil.example", method)).toBeNull();
  }
});

it("limits wrong PINs per address but not guests sharing one", async () => {
  const { room } = await openRoom();
  const wrongPin = room.pin === "000000" ? "000001" : "000000";
  const attempt = (pin: string, address: string) =>
    post(
      "/api/rooms/join",
      { pin, nickname: "小明", token: newToken() },
      // Only the last entry was added by the proxy.
      `${newToken()}, ${address}`
    );
  for (let guest = 0; guest < 10; guest++) {
    expect((await attempt(room.pin, "party")).status).toBe(200);
  }
  const guesses = await Promise.all(
    Array.from({ length: 60 }, () => attempt(wrongPin, "attacker"))
  );
  expect(new Set(guesses.map(({ status }) => status))).toEqual(new Set([404]));
  expect((await attempt(room.pin, "attacker")).status).toBe(429);
  expect((await attempt(room.pin, "party")).status).toBe(200);

  // Finding a room must not give anyone more guesses.
  const find = (pin: string, address: string) =>
    post("/api/rooms/find", { pin }, address);
  expect((await find(room.pin, "attacker")).status).toBe(429);
  for (let n = 0; n < 60; n++) await find(wrongPin, "finder");
  expect((await attempt(room.pin, "finder")).status).toBe(429);
  expect((await find(room.pin, "party")).status).toBe(200);
});

it("keeps to its limits when all requests arrive at once", async () => {
  const { room } = await openRoom();
  const wrongPin = room.pin === "000000" ? "000001" : "000000";
  const statuses = async (count: number, path: string, body: () => object) => {
    const address = newToken();
    const answers = await Promise.all(
      Array.from({ length: count }, () => post(path, body(), address))
    );
    const having = (status: number) =>
      answers.filter((answer) => answer.status === status).length;
    return { ok: having(200), wrong: having(404), refused: having(429) };
  };

  const [guesses, guests, rooms] = await Promise.all([
    statuses(200, "/api/rooms/find", () => ({ pin: wrongPin })),
    // More than the limit, but none of them is wrong.
    statuses(200, "/api/rooms/find", () => ({ pin: room.pin })),
    statuses(50, "/api/rooms", () => ({
      gameId: "fishbowl",
      hostToken: newToken(),
    })),
  ]);
  expect(guesses).toEqual({ ok: 0, wrong: 60, refused: 140 });
  expect(guests).toEqual({ ok: 200, wrong: 0, refused: 0 });
  expect(rooms).toEqual({ ok: 20, wrong: 0, refused: 30 });
});

it("lets nobody hold up others at the same address with unfinished requests", async () => {
  const { room } = await openRoom();
  const unfinished = Array.from({ length: 70 }, () => {
    const socket = net.connect(server.port, "localhost");
    socket.on("error", () => undefined);
    socket.write(
      "POST /api/rooms/find HTTP/1.1\r\nHost: x\r\nX-Forwarded-For: cafe\r\nContent-Length: 99\r\n\r\n{"
    );
    return socket;
  });
  try {
    await Promise.all(unfinished.map((socket) => once(socket, "connect")));
    await new Promise((resolve) => setTimeout(resolve, 100));
    const found = await post("/api/rooms/find", { pin: room.pin }, "cafe");
    expect(found.status).toBe(200);
  } finally {
    unfinished.forEach((socket) => socket.destroy());
  }
});

it("tells whether a guest could join, and nothing else", async () => {
  const { room, host } = await openRoom();
  const find = () => post("/api/rooms/find", { pin: room.pin });
  expect(await find()).toEqual({ status: 200, body: { pin: room.pin } });
  await host.until((snapshot) => countGuests(snapshot) === 0);

  await Promise.all(
    Array.from({ length: 50 }, (_, n) =>
      joinRoom(test.database, {
        pin: room.pin,
        nickname: `P${n}`,
        token: newToken(),
      })
    )
  );
  expect(await find()).toMatchObject({
    status: 409,
    body: { code: "ROOM_FULL" },
  });

  const { token } = host.socket.auth as { token: string };
  await post("/api/rooms/close", { token });
  expect(await find()).toMatchObject({
    status: 404,
    body: { code: "ROOM_NOT_FOUND" },
  });
});

it("turns away unknown sessions and ended rooms", async () => {
  const stranger = connect(newToken());
  await expect.poll(() => stranger.ended).toBe("UNAUTHENTICATED");
  expect(stranger.latest).toBeUndefined();

  const { room, host } = await openRoom();
  await host.until(() => true);
  await test.database.pool.query(
    "UPDATE room SET ended_at = created_at WHERE id = $1",
    [room.roomId]
  );
  const late = connect((host.socket.auth as { token: string }).token);
  await expect.poll(() => late.ended).toBe("ROOM_EXPIRED");
  await expect.poll(() => late.socket.connected).toBe(false);
});

it.each([
  ["a missing token", undefined],
  ["a number", 1],
  ["a list", [newToken()]],
  ["an object that cannot become text", { toString: 1, valueOf: 1 }],
])("turns away %s and keeps running", async (_, token) => {
  const stranger = connect(token);
  await expect.poll(() => stranger.ended).toBe("UNAUTHENTICATED");

  const { host } = await openRoom();
  await host.until(() => true);
});

it("lets only the host close the room, for everyone and for good", async () => {
  const { room, host } = await openRoom();
  const { token: guestToken, device: guest } = await join(room.pin, "小明");
  await guest.until(() => true);
  const close = (token: string) => post("/api/rooms/close", { token });

  expect((await close(guestToken)).status).toBe(403);
  const { token } = host.socket.auth as { token: string };
  // The second request stands for a retry after a lost answer.
  for (let i = 0; i < 2; i++) expect((await close(token)).status).toBe(200);
  await expect.poll(() => host.ended).toBe("ROOM_EXPIRED");
  await expect.poll(() => guest.ended).toBe("ROOM_EXPIRED");
  const late = { pin: room.pin, nickname: "小華", token: newToken() };
  expect((await post("/api/rooms/join", late)).status).toBe(404);
});

it("shows a name to the clue giver only, until time runs out", async () => {
  const room = await (await Room.open(test.database)).prepare();
  const host = connect(room.host);
  const [performer, ...others] = [...room.tokens.values()].map((token) =>
    connect(token)
  ) as [Device, ...Device[]];
  const everyone = [host, performer, ...others];
  const { closesAt } = await room.startTurn();
  const inPhase = (phase: string) =>
    Promise.all(
      everyone.map((device) => device.until(({ view }) => view.phase === phase))
    );

  await inPhase("ACTIVE");
  const { id, text } = performer.latest!.view.secret!.prompt!;
  expect(host.received.join()).not.toContain(text);
  for (const { latest } of others) expect(latest!.view.secret).toBeNull();

  // Nobody sends anything. The server alone ends the turn.
  test.time.now = closesAt;
  await inPhase("WAITING");
  expect(performer.latest!.view.secret).toBeNull();
  expect(host.received.join()).not.toContain(text);
  expect(host.received.join()).not.toContain(`"${id}"`);
  expect(host.latest!.view.turn).toMatchObject({
    closeReason: "deadline",
    points: 0,
  });
});

it("lets only the host remove a guest, who can come back as someone new", async () => {
  const { room, host } = await openRoom();
  const { token: hostToken } = host.socket.auth as { token: string };
  const removed = await join(room.pin, "Mia");
  const other = await join(room.pin, "Leo");
  await Promise.all(
    [host, removed.device, other.device].map((device) =>
      device.until((snapshot) => countGuests(snapshot) === 2)
    )
  );
  const participantId = removed.device.latest!.me.id;
  const remove = (token: string, id = participantId) =>
    post("/api/rooms/remove", { token, participantId: id });

  expect((await remove(other.token)).status).toBe(403);
  // Nobody can remove the host, or a guest of another room.
  const elsewhere = await openRoom();
  const stranger = await join(elsewhere.room.pin, "Zoe");
  await stranger.device.until(() => true);
  await remove(hostToken, host.latest!.me.id);
  await remove(hostToken, stranger.device.latest!.me.id);

  // The second request stands for a retry after a lost answer.
  for (let i = 0; i < 2; i++)
    expect((await remove(hostToken)).status).toBe(200);
  await expect.poll(() => removed.device.ended).toBe("REMOVED");
  await expect.poll(() => removed.device.socket.connected).toBe(false);
  await Promise.all(
    [host, other.device].map((device) =>
      device.until((snapshot) => countGuests(snapshot) === 1)
    )
  );
  await elsewhere.host.until((snapshot) => countGuests(snapshot) === 1);
  expect(other.device.ended).toBeUndefined();
  expect(host.ended).toBeUndefined();

  const late = connect(removed.token);
  await expect.poll(() => late.ended).toBe("UNAUTHENTICATED");
  await join(room.pin, "Mia");
  await host.until((snapshot) => countGuests(snapshot) === 2);
});

it("removes nobody once the teams are fixed, until the next match", async () => {
  const room = await (await Room.open(test.database)).prepare();
  const [participantId] = [...room.tokens.keys()];
  const remove = () =>
    post("/api/rooms/remove", { token: room.host, participantId });
  expect(await remove()).toMatchObject({
    status: 400,
    body: { code: "WRONG_PHASE" },
  });
  for (let round = 0; round < 3; round++) {
    const { performer } = await room.startTurn();
    await room.guess(performer, 4);
  }
  expect((await remove()).body).toMatchObject({ code: "WRONG_PHASE" });
  const next = await post("/api/rooms/next-match", {
    token: room.host,
    finishedMatchId: room.matchId,
    gameId: "fishbowl",
  });
  expect(next.status).toBe(200);
  expect((await remove()).status).toBe(200);
});

it("never takes a guest who is just arriving for a removed one", async () => {
  const { room, host } = await openRoom();
  const guests = await Promise.all(
    Array.from({ length: 30 }, (_, n) => join(room.pin, `P${n}`))
  );
  await Promise.all(
    [host, ...guests.map(({ device }) => device)].map((device) =>
      device.until((snapshot) => countGuests(snapshot) === 30)
    )
  );
  expect(guests.filter(({ device }) => device.ended)).toEqual([]);
});

it("starts another match in the same room, once", async () => {
  const room = await (await Room.open(test.database)).prepare();
  const guestToken = [...room.tokens.values()][0]!;
  const guest = connect(guestToken);
  const request = {
    token: room.host,
    finishedMatchId: room.matchId,
    gameId: "fishbowl",
    settings: { maxPrompts: 2 },
  };
  const next = (fields: object = {}) =>
    post("/api/rooms/next-match", { ...request, ...fields });

  expect((await next()).body).toMatchObject({ code: "WRONG_PHASE" });
  for (let round = 0; round < 3; round++) {
    const { performer } = await room.startTurn();
    await room.guess(performer, 4);
  }
  expect((await next({ token: guestToken })).status).toBe(403);
  expect((await next({ token: "x" })).body).toMatchObject({
    code: "INVALID_COMMAND",
  });

  const [first, again] = [await next(), await next()];
  expect(first.status).toBe(200);
  expect(again.body).toEqual(first.body);
  await guest.until(
    ({ matchId }) => matchId === (first.body as { matchId: string }).matchId
  );
  expect(guest.latest).toMatchObject({
    pin: room.pin,
    view: { phase: "LOBBY", settings: { maxPrompts: 2 } },
  });
  expect(countGuests(guest.latest!)).toBe(4);
});
