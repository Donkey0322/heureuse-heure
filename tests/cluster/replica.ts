import pg from "pg";
import { createDatabase } from "../../src/api/index.ts";
import { startServer } from "../../src/api/server.ts";

/**
 * One API process that tests can kill at an exact moment. The faults live
 * here so that the released server contains none of them.
 */
export type Fault =
  /** After saving a command, before anyone is told. */
  | "after-commit"
  /** After telling the other replicas, before recording that it did. */
  | "after-broadcast";
export type Instruction = { fault: Fault } | { clockOffsetMs: number };

let fault: Fault | undefined;
let clockOffsetMs = 0;
process.on("message", (instruction: Instruction) => {
  if ("fault" in instruction) fault = instruction.fault;
  else clockOffsetMs = instruction.clockOffsetMs;
  process.send!("done");
});

const die = () => {
  process.kill(process.pid, "SIGKILL");
  return new Promise(() => undefined);
};

type Query = (...args: unknown[]) => unknown;
const prototype = pg.Client.prototype as unknown as { query: Query };
const query = prototype.query;
const savedCommand = new WeakSet<object>();
prototype.query = function (this: object, ...args: unknown[]) {
  const sql = String(args[0]);
  if (sql.startsWith("UPDATE outbox") && fault === "after-broadcast") {
    return die();
  }
  if (sql.includes("INSERT INTO command_receipt")) savedCommand.add(this);
  const result = query.apply(this, args);
  if (sql !== "COMMIT") return result;
  const saved = savedCommand.delete(this);
  return saved && fault === "after-commit"
    ? (result as Promise<unknown>).then(die)
    : result;
};

const { DATABASE_URL, REDIS_URL } = process.env;
const database = createDatabase(DATABASE_URL!, async (client) => {
  const { rows } = await client.query<{ ms: number }>(
    "SELECT floor(extract(epoch FROM clock_timestamp()) * 1000)::float8 AS ms"
  );
  return rows[0]!.ms + clockOffsetMs;
});
const server = await startServer(database, {
  port: 0,
  redisUrl: REDIS_URL,
  clientIpHeader: "x-forwarded-for",
});
// Do not outlive the test that started this process.
process.on("disconnect", () => process.exit());
process.send!({ port: server.port });
