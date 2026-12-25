import type { Server as HttpServer } from "node:http";
import { Server, type Socket } from "socket.io";
import { GameError } from "../modules/games/error.ts";
import type { Actor } from "../types/game.ts";
import type { ClientEvents, ServerEvents } from "../types/realtime.ts";
import type { Database } from "./db/database.ts";
import { executeCommand } from "./services/commands.ts";
import { getSession, loadRoom } from "./services/rooms.ts";

type SocketData = { token: string; roomId: string; actor: Actor };
type RoomSocket = Socket<
  ClientEvents,
  ServerEvents,
  Record<string, never>,
  SocketData
>;

export function createRealtime(
  httpServer: HttpServer,
  database: Database,
  { onChange }: { onChange: () => void }
) {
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
  });

  /** The last update of each room, so that devices receive them in order. */
  const updates = new Map<string, Promise<void>>();

  async function update(roomId: string, only?: RoomSocket) {
    const sockets = only
      ? [only]
      : [...io.sockets.sockets.values()].filter(
          (socket) => socket.data.roomId === roomId
        );
    if (sockets.length === 0) return;
    const room = await loadRoom(database, roomId);
    for (const socket of sockets) {
      if (room.open) {
        socket.emit("snapshot", room.snapshotFor(socket.data.actor));
      } else {
        socket.emit("closed", "ROOM_EXPIRED");
        socket.disconnect();
      }
    }
  }

  /** Sends every connected device in a room, or only one, its own view. */
  function publish(roomId: string, only?: RoomSocket): Promise<void> {
    const previous = updates.get(roomId) ?? Promise.resolve();
    const next = previous
      .catch(() => undefined)
      .then(() => update(roomId, only))
      .finally(() => {
        if (updates.get(roomId) === next) updates.delete(roomId);
      });
    updates.set(roomId, next);
    return next;
  }

  io.use((socket, next) => {
    const token = String(socket.handshake.auth.token ?? "");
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
    publish(socket.data.roomId, socket).catch((error: unknown) => {
      // Reconnecting asks for the snapshot again.
      console.error("Could not send a first snapshot", error);
      socket.conn.close();
    });

    socket.on("command", (envelope, acknowledge) => {
      if (typeof acknowledge !== "function") return;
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

  return { publish, close: () => io.close() };
}
