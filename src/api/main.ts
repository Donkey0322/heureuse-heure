import { createDatabase, waitForDatabase } from "./db/database.ts";
import { migrate } from "./db/migrate.ts";
import { startServer } from "./server.ts";

const {
  DATABASE_URL,
  REDIS_URL,
  PORT,
  CLIENT_ORIGIN,
  CLIENT_IP_HEADER,
  RENDER_GIT_COMMIT,
} = process.env;
if (!DATABASE_URL) throw new Error("Set DATABASE_URL.");

const database = createDatabase(DATABASE_URL);
// The hosting shows only this output, so say what a stuck start waits for.
console.log("Connecting to the database");
await waitForDatabase(database);
console.log("Updating the tables");
const applied = await migrate(database);
console.log(applied.length ? `Applied ${applied.join(", ")}` : "Up to date");
const server = await startServer(database, {
  port: Number(PORT ?? 3001),
  redisUrl: REDIS_URL,
  clientOrigins: CLIENT_ORIGIN?.split(",").map((origin) =>
    // Browsers never send a trailing slash.
    origin.trim().replace(/\/$/, "")
  ),
  clientIpHeader: CLIENT_IP_HEADER,
  commit: RENDER_GIT_COMMIT,
});
console.log(`API listening on port ${server.port}`);

async function stop() {
  await server.close();
  await database.pool.end();
}
process.once("SIGTERM", () => void stop());
process.once("SIGINT", () => void stop());
