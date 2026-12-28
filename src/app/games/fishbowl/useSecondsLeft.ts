import { useEffect, useReducer } from "react";

import type { TurnView } from "@/modules/games/fishbowl/view.ts";

const REFRESH_MS = 100;

const URGENT_SECONDS = 10;
export const LAST_SECONDS = 5;

/** Pink as the end comes near, and red for the last seconds. */
export const urgentColor = (seconds: number) =>
  seconds <= LAST_SECONDS
    ? "#ee1c2e"
    : seconds <= URGENT_SECONDS
      ? "#ff689f"
      : undefined;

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

/**
 * How much of the turn is over, from 0 to 1, for something that moves along
 * with the time. It takes a second to get there, so this looks a second ahead.
 */
export function wayOf(turn: TurnView, seconds: number) {
  const total = (turn.deadlineAt - turn.openedAt) / 1000;
  return Math.min(1, Math.max(0, (total - seconds + 1) / total));
}
