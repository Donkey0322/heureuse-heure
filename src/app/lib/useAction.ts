import { useState } from "react";

import type { Command } from "./useRoom.ts";
import type { CommandResult, Rejected } from "@/types/protocol.ts";

export type Send = (command: Command) => Promise<CommandResult | null>;

/** Tracks one button's command from the tap to its outcome. */
export function useAction(send: Send) {
  const [busy, setBusy] = useState(false);
  /** The latest command was accepted. */
  const [done, setDone] = useState(false);
  const [rejection, setRejection] = useState<Rejected | null>(null);

  const run = async (command: Command) => {
    setBusy(true);
    setDone(false);
    setRejection(null);
    const result = await send(command);
    setBusy(false);
    if (result?.status === "accepted") setDone(true);
    else setRejection(result);
  };

  return { busy, done, rejection, run };
}
