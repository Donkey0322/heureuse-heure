import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import type { Database } from "./db/database.ts";
import { createHttpHandler, type HttpOptions } from "./http.ts";
import { createRealtime } from "./realtime.ts";
import { closeOverdueMatches } from "./services/matches.ts";
import { dispatchOutbox } from "./services/outbox.ts";

export type ServerOptions = Omit<HttpOptions, "onChange"> & {
  port: number;
  /** How often to look for deadlines and notifications nobody announced. */
  pollMs?: number;
};

export async function startServer(
  database: Database,
  { port, pollMs = 500, ...httpOptions }: ServerOptions
) {
  let working: Promise<void> | undefined;
  let again = false;

  async function work() {
    do {
      again = false;
      await closeOverdueMatches(database);
      while ((await dispatchOutbox(database, realtime.publish)) > 0);
    } while (again);
  }

  /** Runs the worker now, or once more if it is already running. */
  function wake() {
    if (working) {
      again = true;
      return;
    }
    working = work()
      .catch((error: unknown) => console.error("Worker failed", error))
      .finally(() => (working = undefined));
  }

  const http = createServer(
    createHttpHandler(database, { ...httpOptions, onChange: wake })
  );
  const realtime = createRealtime(http, database, { onChange: wake });
  const timer = setInterval(wake, pollMs);

  await new Promise<void>((resolve, reject) => {
    http.once("error", reject);
    http.listen(port, resolve);
  });

  return {
    port: (http.address() as AddressInfo).port,
    async close() {
      clearInterval(timer);
      await realtime.close();
      await working;
    },
  };
}
