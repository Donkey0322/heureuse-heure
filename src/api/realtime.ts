import { Server } from "socket.io";

import type { Database } from "./db/database.ts";
import type { Actor } from "@/types/game.ts";
import type { ClientEvents, ServerEvents } from "@/types/realtime.ts";
import type { Server as HttpServer } from "node:http";

import { GameError } from "@/modules/games/error.ts";
import { sessionToken } from "@/modules/protocol/schemas.ts";

import { executeCommand } from "./services/commands.ts";
import { getRevisions } from "./services/outbox.ts";
import { getSession, loadRoom } from "./services/rooms.ts";

type SocketData = {
  token: string;
  roomId: string;
  actor: Actor;
  /** Revision of the last snapshot sent. Absent before the first. */
  revision?: number;
};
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

  /** Rooms being updated, and whether they changed again meanwhile. */
  const updates = new Map<string, { again: boolean; done: Promise<void> }>();

  async function update(roomId: string) {
    const ids = io.sockets.adapter.rooms.get(roomId);
    if (!ids) return;
    const room = await loadRoom(database, roomId);
    // Read again: devices may have come and gone while the room was loading.
    for (const id of io.sockets.adapter.rooms.get(roomId) ?? []) {
      const socket = io.sockets.sockets.get(id);
      if (!socket) continue;
      if (!room.open) {
        socket.emit("closed", "ROOM_EXPIRED");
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
    void socket.join(socket.data.roomId);
    refresh(socket.data.roomId).catch((error: unknown) => {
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

  return { refreshAll, refreshStale, close: () => io.close() };
}
