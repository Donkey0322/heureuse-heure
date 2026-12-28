import pg from "pg";

import { createDatabase } from "@/api/index.ts";
import { startServer } from "@/api/server.ts";

/**
 * One API process that tests can kill at an exact moment. The faults live
 * here so that the released server contains none of them.
 */
export type Fault =
  /** After saving a command, before anyone is told. */
  | "after-commit"
  /** After telling the other replicas of a command, before recording that. */
  | "after-broadcast";
export type Instruction =
  | { fault: Fault }
  | { clockOffsetMs: number }
  /** Whether this replica leaves all notifications to the other one. */
  | { idle: boolean };

let fault: Fault | undefined;
/** Whether a command was saved since the fault was set. */
let saved = false;
let idle = false;
let clockOffsetMs = 0;
process.on("message", (instruction: Instruction) => {
  if ("fault" in instruction) {
    fault = instruction.fault;
    saved = false;
  } else if ("idle" in instruction) idle = instruction.idle;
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
  if (idle && sql.startsWith("SELECT id, room_id FROM outbox")) {
    return Promise.resolve({ rows: [] });
  }
  // An older notification may still be on its way. Dying there would lose the
  // command before it is saved.
  if (sql.startsWith("UPDATE outbox") && fault === "after-broadcast" && saved) {
    return die();
  }
  if (sql.includes("INSERT INTO command_receipt")) savedCommand.add(this);
  const result = query.apply(this, args);
  if (sql !== "COMMIT" || !savedCommand.delete(this)) return result;
  return (result as Promise<unknown>).then((value) => {
    saved = true;
    return fault === "after-commit" ? die() : value;
  });
};

const { DATABASE_URL, REDIS_URL, ROOMS_PER_MINUTE } = process.env;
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
  roomsPerMinute: ROOMS_PER_MINUTE ? Number(ROOMS_PER_MINUTE) : undefined,
});
// Do not outlive the test that started this process.
process.on("disconnect", () => process.exit());
process.send!({ port: server.port });
