import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase, executeCommand } from "../../src/api/index.ts";
import {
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

describe("receipts", () => {
  it("returns the original receipt through another connection pool", async () => {
    const room = await prepared();
    const { turnId } = await room.startTurn();
    const envelope = room.envelope("credit", {
      turnId,
      sceneRevision: 1,
      part: "place",
    });
    const first = expectAccepted(
      await executeCommand(test.database, room.host, envelope)
    );

    // The answer was lost. The device retries later, against another process.
    test.time.now += 60_000;
    const other = createDatabase(test.url, async () => test.time.now);
    const second = await executeCommand(other, room.host, envelope);
    await other.pool.end();

    expect(second).toEqual(first);
    expect((await room.view()).scores).toEqual([1, 0]);
    await expectReplayMatches(room);
  });

  it("accepts one of many simultaneous copies of a request", async () => {
    const room = await prepared();
    const { turnId } = await room.startTurn();
    const requestId = randomUUID();
    const fields = { turnId, sceneRevision: 1, part: "place" };
    const results = await room.whileLocked(() =>
      Array.from({ length: 8 }, () =>
        room.send(room.host, "credit", fields, requestId)
      )
    );
    const first = expectAccepted(results[0]!);
    for (const result of results) expect(result).toEqual(first);
    expect((await room.view()).scores).toEqual([1, 0]);
  });

  it("rejects a reused request ID with different contents", async () => {
    const room = await prepared();
    const { turnId } = await room.startTurn();
    const requestId = randomUUID();
    const credit = (part: string) =>
      room.send(room.host, "credit", { turnId, sceneRevision: 1, part }, requestId);
    expectAccepted(await credit("place"));
    expect(await credit("action")).toMatchObject({ code: "REQUEST_CONFLICT" });
  });

  it("leaves no trace when saving fails halfway", async () => {
    const room = await prepared();
    const { turnId } = await room.startTurn();
    const before = await room.snapshot();
    const countNotifications = async () => {
      const { rows } = await test.database.pool.query(
        "SELECT count(*)::int AS n FROM outbox WHERE room_id = $1",
        [room.roomId]
      );
      return rows[0].n;
    };
    const notifications = await countNotifications();
    const envelope = room.envelope("credit", {
      turnId,
      sceneRevision: 1,
      part: "place",
    });
    const { pool } = test.database;
    await pool.query(
      `ALTER TABLE command_receipt ADD CONSTRAINT injected
       CHECK (match_id <> '${room.matchId}') NOT VALID`
    );
    await expect(
      executeCommand(test.database, room.host, envelope)
    ).rejects.toThrow("injected");
    await pool.query("ALTER TABLE command_receipt DROP CONSTRAINT injected");

    expect(await room.snapshot()).toEqual(before);
    expect(await countNotifications()).toBe(notifications);
    await expectReplayMatches(room);
    expectAccepted(await executeCommand(test.database, room.host, envelope));
  });
});
