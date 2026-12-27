import type { State, Turn } from "./state.ts";

/** One point for every name guessed. Derived from the guesses every time. */
export const scoreTurn = (turn: Turn) =>
  turn.guesses.filter(({ counted }) => counted).length;

/** Points per team, in one round or in all of them. */
export const scoreTeams = (state: State, round?: number): number[] =>
  state.teams.map((_, team) =>
    state.turns
      .filter(
        (turn) =>
          turn.team === team && (round === undefined || turn.round === round)
      )
      .reduce((total, turn) => total + scoreTurn(turn), 0)
  );

/** Tied teams share a rank, for example 1, 1, 3. */
export function rank(scores: readonly number[]): number[] {
  return scores.map(
    (score) => 1 + scores.filter((other) => other > score).length
  );
}
