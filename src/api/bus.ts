import { createClient } from "redis";

/** Tells every replica which rooms changed. Messages carry no game data. */
export type Bus = {
  /** Resolves once the message is stored for every replica, or rejects. */
  publish: (roomIds: string[]) => Promise<void>;
  /** While this is false, replicas must look for changes in the database. */
  connected(): boolean;
  /** Counters that the replicas share. They reject while disconnected. */
  counters: SharedCounters | undefined;
  close(): Promise<void>;
};

export type SharedCounters = {
  get(key: string): Promise<number>;
  /** Adds one. The first call starts the time after which the key expires. */
  increment(key: string, expiresInMs: number): Promise<void>;
};

export type BusOptions = {
  onChange: (roomIds: string[]) => void;
  /** Called after connecting, because messages may have been missed. */
  onConnect: () => void;
};

/** For one process alone. */
export const createLocalBus = ({ onChange }: BusOptions): Bus => ({
  publish: async (roomIds) => onChange(roomIds),
  connected: () => true,
  counters: undefined,
  close: async () => undefined,
});

const STREAM = "heureuse:rooms";
/** Only a replica that lags this far behind would miss a message. */
const STREAM_LENGTH = 10_000;
const BLOCK_MS = 1000;
const REPLY_TIMEOUT_MS = 1000;
const RECONNECT_MS = 500;

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Rejects when Redis does not answer, as when the network silently fails. */
async function within<T>(ms: number, reply: Promise<T>): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      reply,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Redis timed out")), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

function connect(url: string) {
  const client = createClient({
    url,
    // Fail at once rather than queue. The caller knows how to go on without.
    disableOfflineQueue: true,
    socket: { reconnectStrategy: false, connectTimeout: REPLY_TIMEOUT_MS },
  });
  // Failures also reject the pending command, which is where they are handled.
  client.on("error", () => undefined);
  return client;
}
type RedisClient = ReturnType<typeof connect>;

/**
 * Uses a Redis stream rather than Socket.IO's Redis adapter. The adapter hides
 * failed writes, and the outbox must not count those as sent.
 */
export function createRedisBus(
  url: string,
  { onChange, onConnect }: BusOptions
): Bus {
  /** Present while both connections work. */
  let writer: RedisClient | undefined;
  let closed = false;
  let announced: boolean | undefined;

  function announce(connected: boolean) {
    if (announced === connected || closed) return;
    announced = connected;
    if (connected) console.log("Connected to Redis");
    else console.error("Redis is unavailable. Polling the database instead.");
  }

  async function write<T>(run: (client: RedisClient) => Promise<T>) {
    const client = writer;
    if (!client) throw new Error("Redis is not connected");
    try {
      return await within(REPLY_TIMEOUT_MS, run(client));
    } catch (error) {
      // Give up both connections. The loop below opens new ones.
      if (writer === client) writer = undefined;
      throw error;
    }
  }

  async function listen() {
    /** Position in the stream. Empty until the first connection. */
    let lastId = "";
    while (!closed) {
      const reading = connect(url);
      const writing = connect(url);
      try {
        await within(
          2 * REPLY_TIMEOUT_MS,
          Promise.all([reading.connect(), writing.connect()])
        );
        if (!lastId) {
          const newest = await within(
            REPLY_TIMEOUT_MS,
            writing.xRevRange(STREAM, "+", "-", { COUNT: 1 })
          );
          lastId = newest?.[0]?.id ?? "0-0";
        }
        writer = writing;
        announce(true);
        onConnect();
        while (!closed && writer === writing) {
          const streams = await within(
            BLOCK_MS + REPLY_TIMEOUT_MS,
            reading.xRead({ key: STREAM, id: lastId }, { BLOCK: BLOCK_MS })
          );
          for (const { id, message } of streams?.[0]?.messages ?? []) {
            lastId = id;
            onChange(JSON.parse(message.rooms ?? "[]") as string[]);
          }
        }
      } catch {
        // Reported by announce(), and retried below.
      }
      writer = undefined;
      for (const client of [reading, writing]) {
        if (client.isOpen) client.destroy();
      }
      announce(false);
      if (!closed) await delay(RECONNECT_MS);
    }
  }
  const listening = listen();

  return {
    async publish(roomIds) {
      await write((client) =>
        client.xAdd(
          STREAM,
          "*",
          { rooms: JSON.stringify(roomIds) },
          {
            TRIM: {
              strategy: "MAXLEN",
              strategyModifier: "~",
              threshold: STREAM_LENGTH,
            },
          }
        )
      );
    },
    connected: () => writer !== undefined,
    counters: {
      get: (key) => write(async (client) => Number(await client.get(key))),
      increment: (key, expiresInMs) =>
        write(async (client) => {
          await client
            .multi()
            .incr(key)
            .pExpire(key, expiresInMs, "NX")
            .exec();
        }),
    },
    async close() {
      closed = true;
      await listening;
    },
  };
}
