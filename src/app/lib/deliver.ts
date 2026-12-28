import type { Socket } from "socket.io-client";

import type { CommandResult } from "../../types/protocol.ts";
import type { ClientEvents, ServerEvents } from "../../types/realtime.ts";

export type RoomSocket = Socket<ServerEvents, ClientEvents>;

const ACK_TIMEOUT_MS = 4000;

/**
 * Repeats one envelope until the server answers it. Losing the connection
 * ends an attempt at once, and the next one goes out on reconnecting.
 * Returns null when there is no longer a socket.
 */
export async function deliver(
  currentSocket: () => RoomSocket | null,
  envelope: unknown
): Promise<CommandResult | null> {
  for (let socket = currentSocket(); socket; socket = currentSocket()) {
    try {
      return await socket
        .timeout(ACK_TIMEOUT_MS)
        .emitWithAck("command", envelope);
    } catch {
      // No answer, so the outcome is unknown.
    }
  }
  return null;
}
