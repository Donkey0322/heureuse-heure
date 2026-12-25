import type { ErrorCode, CommandResult } from "./protocol.ts";
import type { RoomSnapshot } from "./room.ts";

/** Socket events. The handshake carries the session token as `auth.token`. */
export type ServerEvents = {
  /** Sent on connecting and after every change to the room. */
  snapshot: (snapshot: RoomSnapshot) => void;
  /** The session is over. The server then disconnects. */
  closed: (code: ErrorCode) => void;
};

export type ClientEvents = {
  /**
   * Acknowledged once the outcome is stored. Without an acknowledgement the
   * outcome is unknown, and the client repeats the same envelope.
   */
  command: (
    envelope: unknown,
    acknowledge: (result: CommandResult) => void
  ) => void;
};
