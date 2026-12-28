import type { Client, Database } from "@/api/db/database.ts";

import { transaction } from "@/api/db/database.ts";

const BATCH = 100;

/** Records, in the caller's transaction, that a room's devices need an update. */
export async function notifyRoom(client: Client, roomId: string, now: number) {
  await client.query(
    `INSERT INTO outbox (room_id, created_at)
     VALUES ($1, to_timestamp($2 / 1000.0))`,
    [roomId, now]
  );
}

/**
 * Publishes pending notifications and returns how many. If publishing fails or
 * the process stops before the commit they stay pending, so a room may be
 * published twice but never missed. Any number of workers may run this.
 */
export async function dispatchOutbox(
  database: Database,
  publish: (roomIds: string[]) => Promise<void>
): Promise<number> {
  return transaction(database, async (client) => {
    const { rows } = await client.query<{ id: string; room_id: string }>(
      `SELECT id, room_id FROM outbox WHERE dispatched_at IS NULL
       ORDER BY id LIMIT ${BATCH} FOR UPDATE SKIP LOCKED`
    );
    if (rows.length === 0) return 0;
    await publish([...new Set(rows.map((row) => row.room_id))]);
    await client.query(
      "UPDATE outbox SET dispatched_at = clock_timestamp() WHERE id = ANY($1)",
      [rows.map((row) => row.id)]
    );
    return rows.length;
  });
}

/**
 * SQL for the newest notification of the room in the surrounding query. The
 * locks taken by commands and joins make it grow with every committed change.
 */
export const revisionOfRoom = `(
  SELECT coalesce(max(id), 0)::float8 FROM outbox WHERE room_id = room.id
)`;

export async function getRevisions(
  database: Database,
  roomIds: string[]
): Promise<Map<string, number>> {
  const { rows } = await database.pool.query<{ id: string; revision: number }>(
    `SELECT id, ${revisionOfRoom} AS revision FROM room WHERE id = ANY($1)`,
    [roomIds]
  );
  return new Map(rows.map(({ id, revision }) => [id, revision]));
}
