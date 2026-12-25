import { type Client, type Database, transaction } from "../db/database.ts";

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
 * Publishes pending notifications and returns how many. If the process stops
 * before the commit they stay pending, so a room may be published twice but
 * never missed. A room that fails stays pending without holding up the others.
 */
export async function dispatchOutbox(
  database: Database,
  publish: (roomId: string) => Promise<void>
): Promise<number> {
  return transaction(database, async (client) => {
    const { rows } = await client.query<{ id: string; room_id: string }>(
      `SELECT id, room_id FROM outbox WHERE dispatched_at IS NULL
       ORDER BY id LIMIT ${BATCH} FOR UPDATE SKIP LOCKED`
    );
    if (rows.length === 0) return 0;
    const published = new Set<string>();
    await Promise.all(
      [...new Set(rows.map((row) => row.room_id))].map(async (roomId) => {
        try {
          await publish(roomId);
          published.add(roomId);
        } catch (error) {
          console.error("Could not update room", roomId, error);
        }
      })
    );
    const done = rows.filter((row) => published.has(row.room_id));
    await client.query(
      "UPDATE outbox SET dispatched_at = clock_timestamp() WHERE id = ANY($1)",
      [done.map((row) => row.id)]
    );
    return done.length;
  });
}
