import { createDatabase } from "./db/database.ts";
import { migrate } from "./db/migrate.ts";
import { startServer } from "./server.ts";

const { DATABASE_URL, REDIS_URL, PORT, CLIENT_ORIGIN, TRUST_PROXY } = process.env;
if (!DATABASE_URL) throw new Error("Set DATABASE_URL.");

const database = createDatabase(DATABASE_URL);
await migrate(database);
const server = await startServer(database, {
  port: Number(PORT ?? 3001),
  redisUrl: REDIS_URL,
  clientOrigin: CLIENT_ORIGIN,
  trustProxy: TRUST_PROXY === "true",
});
console.log(`API listening on port ${server.port}`);

async function stop() {
  await server.close();
  await database.pool.end();
}
process.once("SIGTERM", () => void stop());
process.once("SIGINT", () => void stop());
