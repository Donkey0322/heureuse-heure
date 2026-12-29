import { afterAll, beforeAll, expect, it } from "vitest";

import { startServer } from "@/api/server.ts";
import { deleteOldRooms } from "@/api/services/rooms.ts";

import { createTestDatabase, expectAccepted, Room } from "./harness.ts";

const DAY = 24 * 60 * 60 * 1000;

let test: Awaited<ReturnType<typeof createTestDatabase>>;
beforeAll(async () => {
  test = await createTestDatabase();
});
afterAll(() => test?.drop());

const tables = [
  "room",
  "participant",
  "match",
  "match_event",
  "command_receipt",
  "outbox",
];
const countRows = async () => {
  const counts = tables.map((table) => `(SELECT count(*)::int FROM ${table})`);
  const { rows } = await test.database.pool.query<{ counts: number[] }>(
    `SELECT ARRAY[${counts.join(", ")}] AS counts`
  );
  return rows[0]!.counts;
};
const endRoom = (room: Room, at: number) =>
  test.database.pool.query(
    "UPDATE room SET ended_at = to_timestamp($2 / 1000.0) WHERE id = $1",
    [room.roomId, at]
  );

it("deletes a room and all it holds 30 days after its end, but no other", async () => {
  const start = test.time.now;
  const kept = await Room.open(test.database);
  await kept.prepare();
  const withoutOld = await countRows();

  const closed = await (await Room.open(test.database)).prepare();
  const { performer } = await closed.startTurn();
  await closed.guess(performer);
  await endRoom(closed, start);
  // Nobody closed this one, so it ended when it expired.
  const expired = await Room.open(test.database);
  await test.database.pool.query(
    "UPDATE room SET expires_at = to_timestamp($2 / 1000.0) WHERE id = $1",
    [expired.roomId, start]
  );

  test.time.now = start + 30 * DAY - 1;
  // Ended less than 30 days ago, although it was opened before.
  await endRoom(kept, start + DAY);
  expect(await deleteOldRooms(test.database)).toBe(0);

  test.time.now = start + 30 * DAY;
  // Several servers may do this at the same moment.
  const deleted = await Promise.all(
    [1, 2, 3].map(() => deleteOldRooms(test.database))
  );
  expect(deleted.reduce((sum, count) => sum + count)).toBe(2);
  expect(await countRows()).toEqual(withoutOld);
});

it("never deletes an open room", async () => {
  const room = await Room.open(test.database);
  await deleteOldRooms(test.database);
  expectAccepted(
    await room.send(room.host, "configure", {
      expectedVersion: 1,
      settings: {},
    })
  );
});

it("cleans up when the server starts, because free hosting often stops it", async () => {
  const old = await Room.open(test.database);
  await endRoom(old, test.time.now - 30 * DAY);
  const server = await startServer(test.database, { port: 0 });
  try {
    await expect
      .poll(async () => {
        const { rows } = await test.database.pool.query(
          "SELECT 1 FROM room WHERE id = $1",
          [old.roomId]
        );
        return rows.length;
      })
      .toBe(0);
  } finally {
    await server.close();
  }
});
