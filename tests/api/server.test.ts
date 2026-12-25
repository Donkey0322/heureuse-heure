import { afterAll, afterEach, beforeAll, expect, it } from "vitest";
import { io, type Socket } from "socket.io-client";
import { joinRoom } from "../../src/api/index.ts";
import { startServer } from "../../src/api/server.ts";
import type { fishbowl } from "../../src/modules/games/index.ts";
import type { CommandResult } from "../../src/types/protocol.ts";
import type { ClientEvents, ServerEvents } from "../../src/types/realtime.ts";
import type { CreatedRoom, RoomSnapshot } from "../../src/types/room.ts";
import { createTestDatabase, newToken } from "./harness.ts";

type Snapshot = RoomSnapshot<ReturnType<typeof fishbowl.view>>;

let test: Awaited<ReturnType<typeof createTestDatabase>>;
let server: Awaited<ReturnType<typeof startServer>>;
const devices: Device[] = [];

beforeAll(async () => {
  test = await createTestDatabase();
  server = await startServer(test.database, { port: 0, trustProxy: true });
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

/** A connected browser: remembers what it was sent, and can wait for more. */
class Device {
  readonly socket: Socket<ServerEvents, ClientEvents>;
  latest: Snapshot | undefined;
  ended: string | undefined;

  constructor(token: string) {
    this.socket = io(`http://localhost:${server.port}`, {
      transports: ["websocket"],
      auth: { token },
      forceNew: true,
      reconnection: false,
    });
    this.socket.on("snapshot", (next) => (this.latest = next as Snapshot));
    this.socket.on("closed", (code) => (this.ended = code));
    this.socket.on("connect_error", ({ message }) => (this.ended = message));
    devices.push(this);
  }

  until(condition: (snapshot: Snapshot) => boolean) {
    return expect
      .poll(() => this.latest !== undefined && condition(this.latest), {
        timeout: 5000,
        interval: 10,
      })
      .toBe(true);
  }

  command(room: CreatedRoom, command: object): Promise<CommandResult> {
    return this.socket.timeout(5000).emitWithAck("command", {
      v: 2,
      requestId: newToken(),
      roomId: room.roomId,
      matchId: room.matchId,
      command,
    });
  }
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
  return { room: body as CreatedRoom, host: new Device(hostToken) };
}

async function join(pin: string, nickname: string) {
  const token = newToken();
  const result = await post("/api/rooms/join", { pin, nickname, token });
  expect(result.status).toBe(200);
  return { token, device: new Device(token) };
}

it("shows the host each guest who joins, without a reload", async () => {
  const { room, host } = await openRoom({ maxPairs: 3 });
  await host.until((snapshot) => countGuests(snapshot) === 0);
  expect(host.latest).toMatchObject({
    pin: room.pin,
    gameId: "fishbowl",
    me: { role: "host" },
    view: { phase: "LOBBY", settings: { maxPairs: 3, turnSeconds: 45 } },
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
    await guest.device.command(room, configure({ maxPairs: 2 }))
  ).toMatchObject({ code: "FORBIDDEN" });
  expect(await host.command(room, configure({ maxPairs: 99 }))).toMatchObject({
    code: "INVALID_COMMAND",
  });
  expect(await host.command(room, configure({ maxPairs: 2 }))).toMatchObject({
    status: "accepted",
  });
  await guest.device.until(({ view }) => view.settings.maxPairs === 2);
});

it("restores a guest who reconnects, as the same person", async () => {
  const { room, host } = await openRoom();
  const { token, device } = await join(room.pin, "小明");
  await device.until(() => true);
  device.socket.disconnect();
  await join(room.pin, "小華");

  const again = new Device(token);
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

it.each([
  ["an unknown game", { gameId: "chess" }, 404, "GAME_UNAVAILABLE"],
  ["a listed but unfinished game", { gameId: "picture-quiz" }, 404, "GAME_UNAVAILABLE"],
  ["settings out of range", { settings: { turnSeconds: 5 } }, 400, "INVALID_SETTINGS"],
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
});

it("turns away unknown sessions and ended rooms", async () => {
  const stranger = new Device(newToken());
  await expect.poll(() => stranger.ended).toBe("UNAUTHENTICATED");
  expect(stranger.latest).toBeUndefined();

  const { room, host } = await openRoom();
  await host.until(() => true);
  await test.database.pool.query(
    "UPDATE room SET ended_at = created_at WHERE id = $1",
    [room.roomId]
  );
  const late = new Device((host.socket.auth as { token: string }).token);
  await expect.poll(() => late.ended).toBe("ROOM_EXPIRED");
  await expect.poll(() => late.socket.connected).toBe(false);
});
