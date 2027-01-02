import type { Prompt, State, Turn } from "./state.ts";

import { MIN_REST_MS, ROUND_COUNT, TEAM_COUNT } from "./limits.ts";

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

/** The time that a turn had left when it emptied the bowl, if it is of use. */
function restOf({ closeReason, closedAt, deadlineAt }: Turn): number {
  if (closeReason !== "empty") return 0;
  const rest = deadlineAt - closedAt!;
  return rest >= MIN_REST_MS ? rest : 0;
}

/**
 * Whose turn is next. Whoever empties the bowl goes on with the time they have
 * left. Otherwise teams alternate and each team's players take turns, also from
 * one round to the next.
 */
export function nextTurn(state: State) {
  const round = currentRound(state);
  if (round === null) return null;
  const last = state.turns.at(-1);
  const rest = last ? restOf(last) : 0;
  if (last && rest > 0) {
    return {
      round,
      team: last.team,
      performerId: state.substituteId ?? last.performerId,
      resumed: true,
      durationMs: rest,
    };
  }
  const taken = state.turns.filter(({ resumed }) => !resumed).length;
  const team = taken % TEAM_COUNT;
  const members = state.teams[team]!;
  const byTeam = Math.floor(taken / TEAM_COUNT);
  return {
    round,
    team,
    performerId: state.substituteId ?? members[byTeam % members.length]!,
    resumed: false,
    durationMs: state.settings.turnSeconds * 1000,
  };
}
