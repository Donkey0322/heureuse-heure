import { useEffect, useReducer } from "react";

import type { TurnView } from "../../../modules/games/fishbowl/view.ts";

const REFRESH_MS = 100;

/**
 * Counts down on the server's clock, also while this device is offline. Zero
 * means the turn is over for this screen, whatever the server has sent so far.
 */
export function useSecondsLeft(turn: TurnView, serverNow: () => number) {
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const timer = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(timer);
  }, []);
  return Math.max(0, Math.ceil((turn.deadlineAt - serverNow()) / 1000));
}
