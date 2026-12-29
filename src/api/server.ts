import { createServer } from "node:http";

import type { Database } from "./db/database.ts";
import type { HttpOptions } from "./http.ts";
import type { RealtimeOptions } from "./realtime.ts";
import type { AddressInfo } from "node:net";

import { createLocalBus, createRedisBus } from "./bus.ts";
import { createAddressReader } from "./clientAddress.ts";
import { createHttpHandler } from "./http.ts";
import { createRealtime } from "./realtime.ts";
import { closeOverdueMatches } from "./services/matches.ts";
import { dispatchOutbox } from "./services/outbox.ts";
import { deleteOldRooms } from "./services/rooms.ts";

/** Repairs updates that Redis lost, however unlikely that is. */
const SWEEP_MS = 5000;
const CLEAN_MS = 60 * 60 * 1000;

export type ServerOptions = Omit<HttpOptions, "onChange"> & {
  port: number;
  connectionsPerAddress?: RealtimeOptions["connectionsPerAddress"];
  /** Connects several replicas. Without it, run only one. */
  redisUrl?: string | undefined;
  /** How often to look for deadlines and notifications nobody announced. */
  pollMs?: number;
};

export async function startServer(
  database: Database,
  {
    port,
    redisUrl,
    pollMs = 500,
    connectionsPerAddress,
    ...httpOptions
  }: ServerOptions
) {
  let working: Promise<void> | undefined;
  let again = false;
  let sweptAt = Date.now();

  async function work() {
    do {
      again = false;
      await closeOverdueMatches(database);
      if (bus.connected()) await dispatch();
      if (!bus.connected() || Date.now() - sweptAt >= SWEEP_MS) {
        sweptAt = Date.now();
        await realtime.refreshStale();
      }
    } while (again);
  }

  async function dispatch() {
    try {
      while ((await dispatchOutbox(database, bus.publish)) > 0);
    } catch (error) {
      // Without Redis the notifications wait, and work() polls instead.
      if (bus.connected()) throw error;
    }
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

  let cleaning: Promise<void> | undefined;
  /** Apart from the worker, so that it never delays the end of a turn. */
  function clean() {
    cleaning ??= deleteOldRooms(database)
      .then((count) => {
        if (count > 0) console.log(`Deleted ${count} old rooms`);
      })
      .catch((error: unknown) =>
        console.error("Could not delete old rooms", error)
      )
      .finally(() => (cleaning = undefined));
  }

  const busOptions = {
    onChange: (roomIds: string[]) => realtime.refreshAll(roomIds),
    onConnect: () => {
      sweptAt = 0;
      wake();
    },
  };
  const bus = redisUrl
    ? createRedisBus(redisUrl, busOptions)
    : createLocalBus(busOptions);
  const http = createServer(
    createHttpHandler(database, bus, { ...httpOptions, onChange: wake })
  );
  const realtime = createRealtime(http, database, {
    addressOf: createAddressReader(httpOptions.clientIpHeader),
    connectionsPerAddress,
    onChange: wake,
  });
  const timer = setInterval(wake, pollMs);

  await new Promise<void>((resolve, reject) => {
    http.once("error", reject);
    http.listen(port, resolve);
  });
  // Also now, because free hosting stops a server after a quiet period.
  clean();
  const cleaner = setInterval(clean, CLEAN_MS);

  return {
    port: (http.address() as AddressInfo).port,
    async close() {
      clearInterval(timer);
      clearInterval(cleaner);
      await realtime.close();
      await Promise.all([working, cleaning]);
      await bus.close();
    },
  };
}
