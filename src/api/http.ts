import type { Bus } from "./bus.ts";
import type { Database } from "./db/database.ts";
import type { ErrorCode } from "@/types/protocol.ts";
import type {
  IncomingMessage,
  RequestListener,
  ServerResponse,
} from "node:http";

import { GameError } from "@/modules/games/error.ts";

import { createRateLimit } from "./rateLimit.ts";
import {
  addDisplay,
  closeRoom,
  createRoom,
  findRoom,
  joinRoom,
  startNextMatch,
} from "./services/rooms.ts";

export type HttpOptions = {
  /** Web client origins, when they differ from this server's. */
  clientOrigins?: string[];
  /**
   * Header in which the hosting provider's proxy reports the client's address.
   * Clients must be unable to set it, or they can evade the rate limits.
   */
  clientIpHeader?: string | undefined;
  /** Rooms that one address may open per minute. */
  roomsPerMinute?: number | undefined;
  /** Commit that this server runs, to tell when a deployment is live. */
  commit?: string | undefined;
  /** Called after a request changed a room. */
  onChange: () => void;
};

const MAX_BODY_BYTES = 16 * 1024;
const MINUTE = 60_000;

const statusOf: Partial<Record<ErrorCode, number>> = {
  FORBIDDEN: 403,
  GAME_UNAVAILABLE: 404,
  RATE_LIMITED: 429,
  ROOM_FULL: 409,
  ROOM_NOT_FOUND: 404,
  UNAVAILABLE: 503,
};

function send(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  });
  response.end(JSON.stringify(body));
}

async function readJson(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new GameError("INVALID_COMMAND");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new GameError("INVALID_COMMAND");
  }
}

export function createHttpHandler(
  database: Database,
  bus: Bus,
  {
    clientOrigins = [],
    clientIpHeader,
    roomsPerMinute = 20,
    commit,
    onChange,
  }: HttpOptions
): RequestListener {
  const roomsCreated = createRateLimit(
    "rooms",
    roomsPerMinute,
    MINUTE,
    bus.counters
  );
  // Guests at an event often share one address, so only wrong PINs count.
  const wrongPins = createRateLimit("pins", 60, MINUTE, bus.counters);

  const addressOf = (request: IncomingMessage) => {
    // Proxies append to a list, so earlier entries can be forged.
    const reported = clientIpHeader
      ? String(request.headers[clientIpHeader.toLowerCase()] ?? "")
          .split(",")
          .at(-1)
      : undefined;
    return reported?.trim() || request.socket.remoteAddress || "unknown";
  };

  /** One limit for all requests with a PIN, or guessing would become easier. */
  const tryPin = async <T>(
    request: IncomingMessage,
    enter: (database: Database, input: unknown) => Promise<T>
  ): Promise<T> => {
    const address = addressOf(request);
    if (await wrongPins.exceeded(address)) throw new GameError("RATE_LIMITED");
    try {
      return await enter(database, await readJson(request));
    } catch (error) {
      if (error instanceof GameError && error.code === "ROOM_NOT_FOUND") {
        await wrongPins.record(address);
      }
      throw error;
    }
  };

  const routes: Record<string, (request: IncomingMessage) => Promise<unknown>> =
    {
      "GET /api/health": async () => {
        await database.pool.query("SELECT 1");
        // Still healthy without Redis: updates only take longer to arrive.
        return {
          status: "ok",
          sync: bus.connected() ? "live" : "polling",
          commit,
        };
      },

      "POST /api/rooms": async (request) => {
        const address = addressOf(request);
        if (await roomsCreated.exceeded(address))
          throw new GameError("RATE_LIMITED");
        const room = await createRoom(database, await readJson(request));
        await roomsCreated.record(address);
        return room;
      },

      "POST /api/rooms/find": (request) => tryPin(request, findRoom),

      "POST /api/rooms/join": async (request) => {
        const guest = await tryPin(request, joinRoom);
        onChange();
        return guest;
      },

      "POST /api/rooms/display": async (request) =>
        addDisplay(database, await readJson(request)),

      "POST /api/rooms/next-match": async (request) => {
        const match = await startNextMatch(database, await readJson(request));
        onChange();
        return match;
      },

      "POST /api/rooms/close": async (request) => {
        const room = await closeRoom(database, await readJson(request));
        onChange();
        return room;
      },
    };

  const handle = async (request: IncomingMessage, response: ServerResponse) => {
    if (clientOrigins.length > 0) {
      const { origin } = request.headers;
      if (origin && clientOrigins.includes(origin)) {
        response.setHeader("Access-Control-Allow-Origin", origin);
      }
      response.setHeader("Vary", "Origin");
      if (request.method === "OPTIONS") {
        response.setHeader("Access-Control-Allow-Headers", "Content-Type");
        response.writeHead(204).end();
        return;
      }
    }
    const path = request.url?.split("?")[0];
    const route = routes[`${request.method} ${path}`];
    if (!route) return send(response, 404, { code: "NOT_FOUND" });
    try {
      send(response, 200, await route(request));
    } catch (error) {
      if (error instanceof GameError) {
        const { code, details } = error;
        return send(response, statusOf[code] ?? 400, { code, details });
      }
      console.error("Request failed", request.method, path, error);
      send(response, 503, { code: "UNAVAILABLE" });
    }
  };

  return (request, response) => void handle(request, response);
}
