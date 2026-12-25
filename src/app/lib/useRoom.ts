import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import type { CommandResult, ErrorCode } from "../../types/protocol.ts";
import type { ClientEvents, ServerEvents } from "../../types/realtime.ts";
import type { RoomSnapshot } from "../../types/room.ts";
import { API_URL } from "./api.ts";
import { newRequestId } from "./session.ts";

const ACK_TIMEOUT_MS = 4000;
const RETRY_MS = 2000;

export type Command = { type: string } & Record<string, unknown>;

/** Keeps one device's view of its room up to date. */
export function useRoom<View>(token: string) {
  const [snapshot, setSnapshot] = useState<RoomSnapshot<View> | null>(null);
  const [online, setOnline] = useState(false);
  /** Set when the session has ended for good. */
  const [closed, setClosed] = useState<ErrorCode | null>(null);
  const socketRef = useRef<Socket<ServerEvents, ClientEvents> | null>(null);

  /** Server time minus this device's time, in milliseconds. */
  const clockOffset = useRef(0);

  useEffect(() => {
    let firstOfConnection = true;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const socket: Socket<ServerEvents, ClientEvents> = io(API_URL || undefined, {
      transports: ["websocket"],
      auth: { token },
      // One connection per mount, even when React mounts twice in development.
      forceNew: true,
    });
    socketRef.current = socket;

    socket.on("connect", () => (firstOfConnection = true));
    socket.on("snapshot", (next) => {
      // Travel time only makes the server look earlier than it is, so the
      // largest difference on a connection is the most accurate.
      const offset = next.serverTimeMs - Date.now();
      clockOffset.current = firstOfConnection
        ? offset
        : Math.max(clockOffset.current, offset);
      firstOfConnection = false;
      setSnapshot(next as RoomSnapshot<View>);
      setOnline(true);
    });
    socket.on("closed", setClosed);
    socket.on("disconnect", (reason) => {
      setOnline(false);
      // The library reconnects by itself except after a server's disconnect.
      if (reason === "io server disconnect") {
        retry = setTimeout(() => socket.connect(), RETRY_MS);
      }
    });
    socket.on("connect_error", (error) => {
      setOnline(false);
      if (error.message === "UNAUTHENTICATED") {
        setClosed("UNAUTHENTICATED");
      } else if (!socket.active) {
        retry = setTimeout(() => socket.connect(), RETRY_MS);
      }
    });

    return () => {
      clearTimeout(retry);
      socketRef.current = null;
      socket.disconnect();
    };
  }, [token]);

  useEffect(() => {
    if (closed) socketRef.current?.disconnect();
  }, [closed]);

  const roomId = snapshot?.roomId;
  const matchId = snapshot?.matchId;

  /**
   * Sends a command until its outcome is known. Every attempt repeats the
   * same request ID, so the server applies it at most once.
   */
  const send = useCallback(
    async (command: Command): Promise<CommandResult | null> => {
      const envelope = {
        v: 2,
        requestId: newRequestId(),
        roomId,
        matchId,
        command,
      };
      while (socketRef.current) {
        try {
          return await socketRef.current
            .timeout(ACK_TIMEOUT_MS)
            .emitWithAck("command", envelope);
        } catch {
          // No answer yet. Repeat, unless the page has gone.
        }
      }
      return null;
    },
    [roomId, matchId]
  );

  /** The time on the server's clock, whatever this device's clock says. */
  const serverNow = useCallback(() => Date.now() + clockOffset.current, []);

  return { snapshot, online, closed, send, serverNow };
}
