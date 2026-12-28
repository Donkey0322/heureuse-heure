import { afterAll, beforeAll, expect, it, vi } from "vitest";

import type * as Crypto from "node:crypto";

import {
  addDisplay,
  createRoom,
  dispatchOutbox,
  getSnapshot,
  joinRoom,
  startNextMatch,
} from "../../src/api/index.ts";

import { createTestDatabase, newToken, Room } from "./harness.ts";

// PINs to hand out before falling back to random ones.
const nextPins = vi.hoisted((): number[] => []);
vi.mock("node:crypto", async (importOriginal) => {
  const crypto = await importOriginal<typeof Crypto>();
  return {
    ...crypto,
    randomInt: (max: number) => nextPins.shift() ?? crypto.randomInt(max),
  };
});

let test: Awaited<ReturnType<typeof createTestDatabase>>;
beforeAll(async () => {
  test = await createTestDatabase();
});
afterAll(() => test?.drop());

const code = (code: string) => expect.objectContaining({ code });

it("creates one room for repeated requests with the same token", async () => {
  const request = { gameId: "fishbowl", hostToken: newToken() };
  const rooms = await Promise.all(
    Array.from({ length: 5 }, () => createRoom(test.database, request))
  );
  expect(new Set(rooms.map((room) => room.roomId)).size).toBe(1);
});

it("gives a repeated join the same guest, and a new device its own", async () => {
  const { pin } = await Room.open(test.database);
  const request = { pin, nickname: "小明", token: newToken() };
  const join = (token = request.token) =>
    joinRoom(test.database, { ...request, token });
  const copies = await Promise.all([join(), join(), join()]);
  expect(new Set(copies.map((guest) => guest.participantId)).size).toBe(1);
  const other = await join(newToken());
  expect(other.participantId).not.toBe(copies[0].participantId);
});

it("rejects unknown games, settings, PINs and tokens", async () => {
  const create = (fields: object) =>
    createRoom(test.database, {
      gameId: "fishbowl",
      hostToken: newToken(),
      ...fields,
    });
  await expect(create({ gameId: "chess" })).rejects.toEqual(
    code("GAME_UNAVAILABLE")
  );
  await expect(create({ settings: { maxPrompts: 99 } })).rejects.toEqual(
    code("INVALID_SETTINGS")
  );
  const room = await Room.open(test.database);
  const unusedPin = room.pin === "000000" ? "000001" : "000000";
  await expect(
    joinRoom(test.database, {
      pin: unusedPin,
      nickname: "小明",
      token: newToken(),
    })
  ).rejects.toEqual(code("ROOM_NOT_FOUND"));
  await expect(getSnapshot(test.database, newToken())).rejects.toEqual(
    code("UNAUTHENTICATED")
  );
});

it("tidies nicknames and limits them to 12 characters", async () => {
  const { pin } = await Room.open(test.database);
  const join = (nickname: string) =>
    joinRoom(test.database, { pin, nickname, token: newToken() });
  const token = newToken();
  await joinRoom(test.database, { pin, nickname: "  Mary   Ann ", token });
  const { participants } = await getSnapshot(test.database, token);
  expect(participants.at(-1)!.nickname).toBe("Mary Ann");
  await join("字".repeat(12));
  for (const refused of ["   ", "字".repeat(13), "a\nb"]) {
    await expect(join(refused)).rejects.toEqual(code("INVALID_COMMAND"));
  }
});

it("keeps rooms apart and leaves switching to the host", async () => {
  const [mine, other] = await Promise.all([
    Room.open(test.database),
    Room.open(test.database),
  ]);
  const version = { expectedVersion: 1 };
  expect(await other.send(mine.host, "lockPool", version)).toMatchObject({
    code: "FORBIDDEN",
  });
  other.roomId = mine.roomId;
  expect(await other.send(mine.host, "lockPool", version)).toMatchObject({
    code: "STALE_MATCH",
  });
  const [guest] = mine.tokens.values();
  await expect(
    startNextMatch(test.database, {
      token: guest!,
      finishedMatchId: mine.matchId,
      gameId: "fishbowl",
    })
  ).rejects.toEqual(code("FORBIDDEN"));
});

it("keeps late guests out of a frozen roster", async () => {
  const room = await (await Room.open(test.database)).prepare();
  const late = room.tokens.get(await room.join("遲到"))!;
  const prompt = { slot: 0, expectedRevision: 0, text: "someone" };
  expect(await room.send(late, "submit", prompt)).toMatchObject({
    code: "FORBIDDEN",
  });
  expect((await room.view(late)).phase).toBe("WAITING");
});

it("keeps notifications that could not be published", async () => {
  const room = await Room.open(test.database);
  await expect(
    dispatchOutbox(test.database, async () => {
      throw new Error("lost connection");
    })
  ).rejects.toThrow("lost connection");

  const published: string[] = [];
  const dispatch = () =>
    dispatchOutbox(test.database, async (ids) => void published.push(...ids));
  expect(await dispatch()).toBeGreaterThan(0);
  expect(published).toContain(room.roomId);
  expect(await dispatch()).toBe(0);
});

it("admits a projector for the host only, once per token", async () => {
  const room = await Room.open(test.database);
  const [guest] = room.tokens.values();
  const displayToken = newToken();
  const add = (fields: object = {}) =>
    addDisplay(test.database, { token: room.host, displayToken, ...fields });

  await expect(add({ token: guest })).rejects.toEqual(code("FORBIDDEN"));
  await expect(add({ displayToken: guest })).rejects.toEqual(code("FORBIDDEN"));
  const display = await add();
  expect(await add()).toEqual(display);
  expect(await room.snapshot(displayToken)).toMatchObject({
    me: { id: display.participantId, role: "display" },
  });
  // A projector neither plays nor controls anything.
  expect(
    await room.send(displayToken, "lockPool", { expectedVersion: 1 })
  ).toMatchObject({ code: "FORBIDDEN" });

  for (let i = 0; i < 4; i++) await add({ displayToken: newToken() });
  await expect(add({ displayToken: newToken() })).rejects.toEqual(
    code("ROOM_FULL")
  );
});

it("expires rooms and releases their PIN", async () => {
  const room = await Room.open(test.database);
  test.time.now += 12 * 60 * 60 * 1000;
  await expect(room.snapshot()).rejects.toEqual(code("ROOM_EXPIRED"));
  await expect(room.join("小明")).rejects.toEqual(code("ROOM_NOT_FOUND"));
  expect(
    await room.send(room.host, "lockPool", { expectedVersion: 1 })
  ).toMatchObject({ code: "ROOM_EXPIRED" });

  nextPins.push(Number(room.pin));
  const successor = await Room.open(test.database);
  expect(successor.pin).toBe(room.pin);
  expect(successor.roomId).not.toBe(room.roomId);
});

it("skips a PIN that another open room is using", async () => {
  nextPins.push(42, 42, 43);
  const [first, second] = [
    await Room.open(test.database),
    await Room.open(test.database),
  ];
  expect([first.pin, second.pin]).toEqual(["000042", "000043"]);
});

it("stores only hashes of session tokens", async () => {
  const room = await Room.open(test.database);
  const { rows } = await test.database.pool.query(
    "SELECT to_jsonb(participant)::text AS row FROM participant WHERE room_id = $1",
    [room.roomId]
  );
  const stored = rows.map(({ row }) => row).join();
  for (const token of [room.host, ...room.tokens.values()]) {
    expect(stored).not.toContain(token);
    expect(stored).not.toContain(Buffer.from(token).toString("hex"));
  }
});
