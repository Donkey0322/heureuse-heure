import pg from "pg";

export type Client = pg.PoolClient;

/** Reads the authoritative time inside a transaction. */
export type Clock = (client: Client) => Promise<number>;

export type Database = { pool: pg.Pool; clock: Clock };

/**
 * clock_timestamp() rather than now(): a transaction may wait for a lock, and
 * the time that counts is the one after it was acquired.
 */
const databaseClock: Clock = async (client) => {
  const { rows } = await client.query<{ ms: number }>(
    "SELECT floor(extract(epoch FROM clock_timestamp()) * 1000)::float8 AS ms"
  );
  return rows[0]!.ms;
};

export function createDatabase(
  connectionString: string,
  clock: Clock = databaseClock
): Database {
  const pool = new pg.Pool({ connectionString, max: 20 });
  // The database closes connections when it restarts. Without these listeners
  // that would stop the server. The pool replaces a lost connection, and a
  // query that was using it fails by itself.
  pool.on("connect", (client) => client.on("error", () => undefined));
  pool.on("error", (error) =>
    console.error("Lost a database connection:", error.message)
  );
  return { pool, clock };
}

export async function transaction<T>(
  { pool }: Database,
  work: (client: Client) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  let failure: Error | undefined;
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch((rollbackError: Error) => {
      failure = rollbackError;
    });
    throw error;
  } finally {
    // A connection that could not roll back is discarded.
    client.release(failure);
  }
}
