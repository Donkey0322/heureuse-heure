import { ROUND_COUNT, TEAM_COUNT } from "./limits.ts";
import type { Prompt, State, Turn } from "./state.ts";

/** Names that nobody has guessed yet in a round. */
export function promptsLeft(state: State, round: number): Prompt[] {
  const guessed = new Set(
    state.turns
      .filter((turn) => turn.round === round)
      .flatMap((turn) => turn.guesses)
      .filter(({ counted }) => counted)
      .map(({ promptId }) => promptId)
  );
  return state.prompts.filter(({ id }) => !guessed.has(id));
}

/**
 * The name on the clue giver's screen, and the only other one they may switch
 * to. After a skip that is the skipped name, until it is guessed. This way
 * nobody can look through the bowl for an easy name.
 */
export function shownPrompts({ queue, skipped, returned }: Turn) {
  const [first, second] = queue;
  if (first === undefined || second === undefined || first !== skipped) {
    return { shown: first ?? null, other: null };
  }
  return returned
    ? { shown: first, other: second }
    : { shown: second, other: first };
}

/** The first round with names left, or null when the game is over. */
export function currentRound(state: State): number | null {
  for (let round = 0; round < ROUND_COUNT; round++) {
    if (promptsLeft(state, round).length > 0) return round;
  }
  return null;
}

/**
 * Whose turn is next. Teams alternate and each team's players take turns, also
 * from one round to the next.
 */
export function nextTurn(state: State) {
  const round = currentRound(state);
  if (round === null) return null;
  const team = state.turns.length % TEAM_COUNT;
  const members = state.teams[team]!;
  const turnsTaken = Math.floor(state.turns.length / TEAM_COUNT);
  return {
    round,
    team,
    performerId:
      state.substituteId ?? members[turnsTaken % members.length]!,
  };
}
