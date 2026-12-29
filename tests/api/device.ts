import { io } from "socket.io-client";
import { expect } from "vitest";

import type { fishbowl } from "@/modules/games/index.ts";
import type { CommandResult } from "@/types/protocol.ts";
import type { ClientEvents, ServerEvents } from "@/types/realtime.ts";
import type { CreatedRoom, RoomSnapshot } from "@/types/room.ts";
import type { Socket } from "socket.io-client";

import { newToken } from "./harness.ts";

export type Snapshot = RoomSnapshot<ReturnType<typeof fishbowl.view>>;

/** A connected browser: remembers what it was sent, and can wait for more. */
export class Device {
  readonly socket: Socket<ServerEvents, ClientEvents>;
  latest: Snapshot | undefined;
  /** Everything this device was ever sent, as text. */
  readonly received: string[] = [];
  ended: string | undefined;

  /** Takes any token, because a stranger may send anything. */
  constructor(
    port: number,
    token: unknown,
    extraHeaders: Record<string, string> = {}
  ) {
    this.socket = io(`http://localhost:${port}`, {
      transports: ["websocket"],
      auth: { token },
      extraHeaders,
      forceNew: true,
      reconnection: false,
    });
    this.socket.on("snapshot", (next) => {
      this.latest = next as Snapshot;
      this.received.push(JSON.stringify(next));
    });
    this.socket.on("closed", (code) => (this.ended = code));
    this.socket.on("connect_error", ({ message }) => (this.ended = message));
  }

  until(condition: (snapshot: Snapshot) => boolean) {
    return expect
      .poll(() => this.latest !== undefined && condition(this.latest), {
        timeout: 5000,
        interval: 10,
      })
      .toBe(true);
  }

  command(
    room: Pick<CreatedRoom, "roomId" | "matchId">,
    command: object,
    requestId = newToken()
  ): Promise<CommandResult> {
    return this.socket.timeout(5000).emitWithAck("command", {
      v: 2,
      requestId,
      roomId: room.roomId,
      matchId: room.matchId,
      command,
    });
  }
}
