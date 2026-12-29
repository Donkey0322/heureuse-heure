import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { io } from "socket.io-client";

import type { RoomSocket } from "./deliver.ts";
import type { CommandResult, ErrorCode } from "@/types/protocol.ts";
import type { RoomSnapshot } from "@/types/room.ts";

import { deliver } from "./deliver.ts";
import { API_URL, serverAnswered } from "./server.ts";
import { newRequestId } from "./session.ts";

const RETRY_MS = 2000;

export type Command = { type: string } & Record<string, unknown>;

// The browser can notice a network loss before the socket heartbeat expires.
function watchNetwork(notify: () => void) {
  window.addEventListener("offline", notify);
  window.addEventListener("online", notify);
  return () => {
    window.removeEventListener("offline", notify);
    window.removeEventListener("online", notify);
  };
}

/** Keeps one device's view of its room up to date. */
export function useRoom<View>(token: string) {
  const [snapshot, setSnapshot] = useState<RoomSnapshot<View> | null>(null);
  const connected = useSyncExternalStore(watchNetwork, () => navigator.onLine);
  const [online, setOnline] = useState(false);
  /** Set when the session has ended for good. */
  const [closed, setClosed] = useState<ErrorCode | null>(null);
  const socketRef = useRef<RoomSocket | null>(null);

  /** Server time minus this device's time, in milliseconds. */
  const clockOffset = useRef(0);

  useEffect(() => {
    let firstOfConnection = true;
    let over = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const socket: RoomSocket = io(API_URL || undefined, {
      transports: ["websocket"],
      auth: { token },
      // One connection per mount, even when React mounts twice in development.
      forceNew: true,
    });
    socketRef.current = socket;

    socket.on("connect", () => (firstOfConnection = true));
    socket.on("snapshot", (next) => {
      serverAnswered();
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
    socket.on("closed", (code) => {
      over = true;
      setClosed(code);
    });
    socket.on("disconnect", (reason) => {
      setOnline(false);
      // The library reconnects by itself except after a server's disconnect.
      if (reason === "io server disconnect" && !over) {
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
      return deliver(() => socketRef.current, envelope);
    },
    [roomId, matchId]
  );

  /** The time on the server's clock, whatever this device's clock says. */
  const serverNow = useCallback(() => Date.now() + clockOffset.current, []);

  return { snapshot, online: online && connected, closed, send, serverNow };
}
