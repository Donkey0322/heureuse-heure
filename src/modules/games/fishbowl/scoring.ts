import { parts } from "./commands.ts";
import type { State, Turn } from "./state.ts";

/**
 * One point per credited part, plus one if both were accepted during play
 * strictly before halfway. Derived from the recorded credits every time.
 */
export function scoreTurn(turn: Turn): number {
  const credits = parts.flatMap((part) => {
    const credit = turn.credits[part];
    return credit && !credit.revoked ? [credit] : [];
  });
  if (credits.length < parts.length) return credits.length;
  if (turn.openedAt === null || turn.deadlineAt === null) return credits.length;

  const halfway = (turn.openedAt + turn.deadlineAt) / 2;
  const early = credits.every(
    ({ acceptedAt }) => acceptedAt !== null && acceptedAt < halfway
  );
  return credits.length + (early ? 1 : 0);
}

export function scoreTeams(state: State): number[] {
  return state.teams.map((_, team) =>
    state.turns
      .filter((turn) => turn.team === team)
      .reduce((total, turn) => total + scoreTurn(turn), 0)
  );
}

/** Tied teams share a rank, for example 1, 1, 3. */
export function rank(scores: readonly number[]): number[] {
  return scores.map(
    (score) => 1 + scores.filter((other) => other > score).length
  );
}
