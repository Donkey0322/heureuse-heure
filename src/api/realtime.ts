import { Server } from "socket.io";

import type { Database } from "./db/database.ts";
import type { Actor } from "@/types/game.ts";
import type { ClientEvents, ServerEvents } from "@/types/realtime.ts";
import type { Server as HttpServer, IncomingMessage } from "node:http";

import { GameError } from "@/modules/games/error.ts";
import { sessionToken } from "@/modules/protocol/schemas.ts";

import { createAllowance } from "./rateLimit.ts";
import { executeCommand } from "./services/commands.ts";
import { getRevisions } from "./services/outbox.ts";
import { getSession, loadRoom } from "./services/rooms.ts";

/** The part of Engine.IO's socket that is used here. */
type Connection = {
  request: IncomingMessage;
  once(event: "close", listener: () => void): void;
};

type SocketData = {
  token: string;
  roomId: string;
  actor: Actor;
  /** Revision of the last snapshot sent. Absent before the first. */
  revision?: number;
};

/** Far more than anyone taps, also when a lost connection returns. */
const COMMANDS_PER_WINDOW = 60;
const COMMAND_WINDOW_MS = 10_000;
/** Several tabs, and connections whose loss the server has not noticed yet. */
const CONNECTIONS_PER_PARTICIPANT = 10;

export type RealtimeOptions = {
  addressOf: (request: IncomingMessage) => string;
  /** Open connections per address. Everyone at an event may share one. */
  connectionsPerAddress?: number | undefined;
  onChange: () => void;
};

export function createRealtime(
  httpServer: HttpServer,
  database: Database,
  { addressOf, connectionsPerAddress = 500, onChange }: RealtimeOptions
) {
  /** Open connections by address, including those without a session yet. */
  const connections = new Map<string, number>();
  const mayCommand = createAllowance(COMMANDS_PER_WINDOW, COMMAND_WINDOW_MS);

  const io = new Server<
    ClientEvents,
    ServerEvents,
    Record<string, never>,
    SocketData
  >(httpServer, {
    // Without the polling transport, a client need not return to the same
    // replica. Sessions use tokens rather than cookies, so origin is no concern.
    transports: ["websocket"],
    maxHttpBufferSize: 16 * 1024,
    serveClient: false,
    allowRequest: (request, decide) =>
      decide(
        null,
        (connections.get(addressOf(request)) ?? 0) < connectionsPerAddress
      ),
  });
  io.engine.on("connection", (connection: Connection) => {
    const address = addressOf(connection.request);
    connections.set(address, (connections.get(address) ?? 0) + 1);
    connection.once("close", () => {
      const left = connections.get(address)! - 1;
      if (left > 0) connections.set(address, left);
      else connections.delete(address);
    });
  });

  /** Rooms being updated, and whether they changed again meanwhile. */
  const updates = new Map<string, { again: boolean; done: Promise<void> }>();

  async function update(roomId: string) {
    const ids = io.sockets.adapter.rooms.get(roomId);
    if (!ids) return;
    const present = new Set(ids);
    const room = await loadRoom(database, roomId);
    // Read again: devices may have come and gone while the room was loading.
    for (const id of io.sockets.adapter.rooms.get(roomId) ?? []) {
      const socket = io.sockets.sockets.get(id);
      if (!socket) continue;
      if (!room.open) {
        socket.emit("closed", "ROOM_EXPIRED");
        socket.disconnect();
      } else if (!room.has(socket.data.actor)) {
        // Someone who came while the room was loading gets another update.
        if (!present.has(id)) continue;
        socket.emit("closed", "REMOVED");
        socket.disconnect();
      } else if (socket.data.revision !== room.revision) {
        socket.emit("snapshot", room.snapshotFor(socket.data.actor));
        socket.data.revision = room.revision;
      }
    }
  }

  /**
   * Brings this replica's devices in a room up to date. Calls during an update
   * share one more update, so devices receive snapshots in order.
   */
  function refresh(roomId: string): Promise<void> {
    const running = updates.get(roomId);
    if (running) {
      running.again = true;
      return running.done;
    }
    const entry = { again: true, done: Promise.resolve() };
    updates.set(roomId, entry);
    entry.done = (async () => {
      try {
        while (entry.again) {
          entry.again = false;
          await update(roomId);
        }
      } finally {
        updates.delete(roomId);
      }
    })();
    return entry.done;
  }

  function refreshAll(roomIds: Iterable<string>) {
    for (const roomId of roomIds) {
      // Devices keep their old revision, so refreshStale() tries again.
      refresh(roomId).catch((error: unknown) =>
        console.error("Could not update room", roomId, error)
      );
    }
  }

  /** Finds and repairs updates that this replica was never told about. */
  async function refreshStale() {
    const oldest = new Map<string, number>();
    for (const { data } of io.sockets.sockets.values()) {
      if (data.revision === undefined) continue;
      oldest.set(
        data.roomId,
        Math.min(data.revision, oldest.get(data.roomId) ?? Infinity)
      );
    }
    if (oldest.size === 0) return;
    const newest = await getRevisions(database, [...oldest.keys()]);
    refreshAll(
      [...oldest].flatMap(([roomId, revision]) =>
        revision < (newest.get(roomId) ?? 0) ? [roomId] : []
      )
    );
  }

  io.use((socket, next) => {
    // Strangers can send anything here, and an error thrown in this function
    // would stop the server.
    const parsed = sessionToken.safeParse(socket.handshake.auth.token);
    if (!parsed.success) return next(new Error("UNAUTHENTICATED"));
    const token = parsed.data;
    getSession(database, token).then(
      ({ roomId, actor }) => {
        Object.assign(socket.data, { token, roomId, actor });
        next();
      },
      (error: unknown) => {
        if (error instanceof GameError) return next(new Error(error.code));
        console.error("Could not authenticate a socket", error);
        next(new Error("UNAVAILABLE"));
      }
    );
  });

  io.on("connection", (socket) => {
    const { roomId, actor } = socket.data;
    void socket.join([roomId, actor.id]);
    const own = io.sockets.adapter.rooms.get(actor.id);
    if (own && own.size > CONNECTIONS_PER_PARTICIPANT) {
      // The oldest, because the newest is the one that someone is looking at.
      const [oldest] = own;
      io.sockets.sockets.get(oldest!)?.disconnect(true);
    }
    refresh(roomId).catch((error: unknown) => {
      // Reconnecting asks for the snapshot again.
      console.error("Could not send a first snapshot", error);
      socket.conn.close();
    });

    socket.on("command", (envelope, acknowledge) => {
      if (typeof acknowledge !== "function") return;
      // Silence tells the client to repeat the command later. A refusal could
      // be wrong, if this repeats a command that was already accepted.
      if (!mayCommand(actor.id)) return;
      executeCommand(database, socket.data.token, envelope).then(
        (result) => {
          acknowledge(result);
          onChange();
        },
        // The outcome is unknown, so stay silent and let the client retry.
        (error: unknown) => console.error("Command failed", error)
      );
    });
  });

  return { refreshAll, refreshStale, close: () => io.close() };
}
