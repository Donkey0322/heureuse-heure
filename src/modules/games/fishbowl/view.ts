import type { Settings } from "./commands.ts";
import type { Phase, Prompt, State, Turn } from "./state.ts";
import type { Actor } from "@/types/game.ts";

import { ROUND_COUNT } from "./limits.ts";
import {
  currentRound,
  nextTurn,
  promptsLeft,
  shownPrompts,
} from "./progress.ts";
import { rank, scoreTeams, scoreTurn } from "./scoring.ts";

export type TurnView = {
  id: string;
  round: number;
  team: number;
  performerId: string;
  deadlineAt: number;
  /** The length of a whole turn. One that goes on has only the rest of it. */
  fullMs: number;
  closeReason: Turn["closeReason"];
  points: number;
};

/** What only the clue giver sees, during their turn. */
export type ClueGiverView = {
  /** The name to describe. */
  prompt: Prompt;
  /** Not while a skipped name is waiting, nor for the last name. */
  canSkip: boolean;
  /** The name they may switch to after their skip. */
  other: Prompt | null;
};

export type View = {
  phase: Phase;
  version: number;
  settings: Settings;
  teams: string[][];
  submissionCounts: Record<string, number>;
  ownSubmissions: { slot: number; revision: number; text: string }[];
  /** The round being played, or the last one after the game. */
  round: number;
  /** How many names are in the bowl, and how many of them are left. */
  prompts: { total: number; left: number };
  /** The latest turn, until the next one starts. */
  turn: TurnView | null;
  /** Who gives clues next. Present between turns. */
  next: {
    round: number;
    team: number;
    performerId: string;
    /** What the clue giver has left, if their turn goes on. */
    secondsLeft: number | null;
  } | null;
  /** Who gives clues after the running turn, unless that turn ends the game. */
  follower: string | null;
  /** Present for the clue giver during their turn only. */
  secret: ClueGiverView | null;
  /** The guesses of the latest turn, for the host to correct between turns. */
  guesses: (Prompt & { counted: boolean })[] | null;
  scores: number[];
  roundScores: number[][];
  /** Both present once the match has finished. */
  ranks: number[] | null;
  names: string[] | null;
};

const promptOf = (state: State, id: string) =>
  state.prompts.find((prompt) => prompt.id === id)!;

function viewSecret(state: State, turn: Turn): ClueGiverView {
  const { shown, other } = shownPrompts(turn);
  return {
    // An empty queue ends the turn, so an open one always shows a name.
    prompt: promptOf(state, shown!),
    canSkip: turn.skipped === null && turn.queue.length > 1,
    other: other ? promptOf(state, other) : null,
  };
}

function viewNext(state: State): View["next"] {
  const { round, team, performerId, resumed, durationMs } = nextTurn(state)!;
  return {
    round,
    team,
    performerId,
    secondsLeft: resumed ? Math.ceil(durationMs / 1000) : null,
  };
}

const viewGuesses = (state: State, turn: Turn) =>
  turn.guesses.map(({ promptId, counted }) => ({
    ...promptOf(state, promptId),
    counted,
  }));

/** Builds what one viewer may see. Contributors stay anonymous to everyone. */
export function view(state: State, viewer: Actor): View {
  const scores = scoreTeams(state);
  const turn = state.turns.at(-1);
  const round = currentRound(state) ?? ROUND_COUNT - 1;
  const active = state.phase === "ACTIVE";
  const finished = state.phase === "FINISHED";
  return {
    phase: state.phase,
    version: state.version,
    settings: state.settings,
    teams: state.teams,
    submissionCounts: Object.fromEntries(
      state.teams
        .flat()
        .map((id) => [
          id,
          state.submissions.filter((s) => s.contributorId === id).length,
        ])
    ),
    ownSubmissions: state.submissions
      .filter((submission) => submission.contributorId === viewer.id)
      .map(({ slot, revision, text }) => ({ slot, revision, text })),
    round,
    prompts: {
      total: state.prompts.length,
      left: promptsLeft(state, round).length,
    },
    turn: turn
      ? {
          id: turn.id,
          round: turn.round,
          team: turn.team,
          performerId: turn.performerId,
          deadlineAt: turn.deadlineAt,
          fullMs: state.settings.turnSeconds * 1000,
          closeReason: turn.closeReason,
          points: scoreTurn(turn),
        }
      : null,
    next: state.phase === "WAITING" ? viewNext(state) : null,
    follower: active ? (nextTurn(state)?.performerId ?? null) : null,
    // By ID alone, so no host or shared screen can ever receive it.
    secret:
      active && turn?.performerId === viewer.id
        ? viewSecret(state, turn)
        : null,
    // Not while a turn runs, when the host's screen is on show for everyone.
    guesses:
      turn && !active && viewer.role === "host"
        ? viewGuesses(state, turn)
        : null,
    scores,
    roundScores: Array.from({ length: ROUND_COUNT }, (_, index) =>
      scoreTeams(state, index)
    ),
    ranks: finished ? rank(scores) : null,
    names: finished ? state.prompts.map(({ text }) => text) : null,
  };
}
