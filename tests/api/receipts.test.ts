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
    const { performer } = await room.startTurn();
    const envelope = room.envelope("guess", await room.shown(performer));
    const first = expectAccepted(
      await executeCommand(test.database, performer, envelope)
    );

    // The answer was lost. The device retries later, against another process.
    test.time.now += 60_000;
    const other = createDatabase(test.url, async () => test.time.now);
    const second = await executeCommand(other, performer, envelope);
    await other.pool.end();

    expect(second).toEqual(first);
    expect((await room.view()).scores).toEqual([1, 0]);
    await expectReplayMatches(room);
  });

  it("accepts one of many simultaneous copies of a request", async () => {
    const room = await prepared();
    const { performer } = await room.startTurn();
    const requestId = randomUUID();
    const fields = await room.shown(performer);
    const results = await room.whileLocked(() =>
      Array.from({ length: 8 }, () =>
        room.send(performer, "guess", fields, requestId)
      )
    );
    const first = expectAccepted(results[0]!);
    for (const result of results) expect(result).toEqual(first);
    expect((await room.view()).scores).toEqual([1, 0]);
  });

  it("rejects a reused request ID with different contents", async () => {
    const room = await prepared();
    const { performer } = await room.startTurn();
    const requestId = randomUUID();
    const guess = async () =>
      room.send(performer, "guess", await room.shown(performer), requestId);
    expectAccepted(await guess());
    expect(await guess()).toMatchObject({ code: "REQUEST_CONFLICT" });
  });

  it("leaves no trace when saving fails halfway", async () => {
    const room = await prepared();
    const { performer } = await room.startTurn();
    const before = await room.snapshot();
    const countNotifications = async () => {
      const { rows } = await test.database.pool.query(
        "SELECT count(*)::int AS n FROM outbox WHERE room_id = $1",
        [room.roomId]
      );
      return rows[0].n;
    };
    const notifications = await countNotifications();
    const envelope = room.envelope("guess", await room.shown(performer));
    const { pool } = test.database;
    await pool.query(
      `ALTER TABLE command_receipt ADD CONSTRAINT injected
       CHECK (match_id <> '${room.matchId}') NOT VALID`
    );
    await expect(
      executeCommand(test.database, performer, envelope)
    ).rejects.toThrow("injected");
    await pool.query("ALTER TABLE command_receipt DROP CONSTRAINT injected");

    expect(await room.snapshot()).toEqual(before);
    expect(await countNotifications()).toBe(notifications);
    await expectReplayMatches(room);
    expectAccepted(await executeCommand(test.database, performer, envelope));
  });
});
