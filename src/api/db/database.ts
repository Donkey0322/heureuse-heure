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

/** Without a limit, a silent database would keep the server waiting forever. */
const CONNECT_TIMEOUT_MS = 10_000;

export function createDatabase(
  connectionString: string,
  clock: Clock = databaseClock,
  connectionTimeoutMillis = CONNECT_TIMEOUT_MS
): Database {
  const pool = new pg.Pool({
    connectionString,
    max: 20,
    connectionTimeoutMillis,
  });
  // The database closes connections when it restarts. Without these listeners
  // that would stop the server. The pool replaces a lost connection, and a
  // query that was using it fails by itself.
  pool.on("connect", (client) => client.on("error", () => undefined));
  pool.on("error", (error) =>
    console.error("Lost a database connection:", error.message)
  );
  return { pool, clock };
}

/**
 * Resolves once the database answers. It may start later than the server, so
 * one failure is no reason to stop.
 */
export async function waitForDatabase(
  { pool }: Database,
  { attempts = 5, pauseMs = 3000 } = {}
) {
  for (let attempt = 1; ; attempt++) {
    try {
      await pool.query("SELECT 1");
      return;
    } catch (error) {
      const { message, code } = error as Error & { code?: string };
      console.error(
        `No answer from the database (attempt ${attempt} of ${attempts}):`,
        // A refused connection has only a code.
        message || code
      );
      if (attempt === attempts) {
        throw new Error("Gave up waiting for the database.", { cause: error });
      }
      await new Promise((resolve) => setTimeout(resolve, pauseMs));
    }
  }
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
