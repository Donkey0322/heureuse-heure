import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeOverdueMatches, createDatabase } from "../../src/api/index.ts";
import {
  codes,
  createTestDatabase,
  expectAccepted,
  expectReplayMatches,
  Room,
} from "./harness.ts";

let test: Awaited<ReturnType<typeof createTestDatabase>>;
beforeAll(async () => {
  test = await createTestDatabase();
});
afterAll(() => test?.drop());

const prepared = async () => (await Room.open(test.database)).prepare();
const closeEvents = async (room: Room) =>
  (await expectReplayMatches(room)).filter(({ kind }) => kind === "deadline");

describe("deadlines", () => {
  it("closes a turn once when the host and several workers collide", async () => {
    const rooms = await Promise.all(Array.from({ length: 10 }, prepared));
    const turns = await Promise.all(rooms.map((room) => room.startTurn()));
    test.time.now = turns[0]!.deadlineAt;
    const [hostResults] = await Promise.all([
      Promise.all(
        rooms.map((room, index) =>
          room.send(room.host, "close", { turnId: turns[index]!.turnId })
        )
      ),
      ...Array.from({ length: 4 }, () => closeOverdueMatches(test.database)),
    ]);
    expect(new Set(codes(hostResults))).toEqual(new Set(["TURN_CLOSED"]));
    for (const room of rooms) {
      expect((await room.view()).turns[0]).toMatchObject({
        closeReason: "deadline",
      });
      expect(await closeEvents(room)).toHaveLength(1);
    }
    expect(await closeOverdueMatches(test.database)).toBe(0);
  });

  it("keeps the deadline when the late command itself is rejected", async () => {
    const room = await prepared();
    const { turnId, deadlineAt } = await room.startTurn();
    const credit = (part: string) =>
      room.send(room.host, "credit", { turnId, sceneRevision: 1, part });
    test.time.now = deadlineAt - 1;
    expectAccepted(await credit("place"));
    test.time.now = deadlineAt;
    expect(await credit("action")).toMatchObject({ code: "TURN_CLOSED" });
    expect(await closeEvents(room)).toHaveLength(1);
    expect((await room.view()).scores).toEqual([1, 0]);
  });

  it("counts time spent waiting for the lock", async () => {
    const room = await prepared();
    const { turnId, deadlineAt } = await room.startTurn();
    test.time.now = deadlineAt - 1;
    const [result] = await room.whileLocked(() => {
      const pending = room.send(room.host, "credit", {
        turnId,
        sceneRevision: 1,
        part: "place",
      });
      setTimeout(() => (test.time.now = deadlineAt), 50);
      return [pending];
    });
    expect(result).toMatchObject({ code: "TURN_CLOSED" });
  });

  it("uses the database clock by default", async () => {
    const real = createDatabase(test.url);
    const room = await Room.open(real);
    const { serverTimeMs } = await room.snapshot();
    await real.pool.end();
    expect(Math.abs(serverTimeMs - Date.now())).toBeLessThan(5000);
  });
});
