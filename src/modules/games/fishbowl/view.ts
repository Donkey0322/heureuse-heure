import type { Actor } from "../../../types/game.ts";
import type { Settings } from "./commands.ts";
import { ROUND_COUNT } from "./limits.ts";
import {
  currentRound,
  nextTurn,
  promptsLeft,
  shownPrompts,
} from "./progress.ts";
import { rank, scoreTeams, scoreTurn } from "./scoring.ts";
import type { Phase, Prompt, State, Turn } from "./state.ts";

export type TurnView = {
  id: string;
  round: number;
  team: number;
  performerId: string;
  openedAt: number;
  deadlineAt: number;
  closeReason: Turn["closeReason"];
  points: number;
};

/** What only the clue giver sees. */
export type ClueGiverView = {
  /** The name to describe. Absent once the turn is over. */
  prompt: Prompt | null;
  /** Each turn has one skip, and the last name cannot be skipped. */
  canSkip: boolean;
  /** The name they may switch to after their skip. */
  other: Prompt | null;
  /** What they marked as guessed, to correct mistakes after the turn. */
  guesses: (Prompt & { counted: boolean })[];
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
  next: { round: number; team: number; performerId: string } | null;
  /** Present for the clue giver of the latest turn only. */
  secret: ClueGiverView | null;
  scores: number[];
  roundScores: number[][];
  /** Both present once the match has finished. */
  ranks: number[] | null;
  names: string[] | null;
};

function viewSecret(state: State, turn: Turn): ClueGiverView {
  const promptOf = (id: string) =>
    state.prompts.find((prompt) => prompt.id === id)!;
  const open = state.phase === "ACTIVE";
  const { shown, other } = shownPrompts(turn);
  return {
    prompt: open && shown ? promptOf(shown) : null,
    canSkip: open && turn.skipped === null && turn.queue.length > 1,
    other: open && other ? promptOf(other) : null,
    guesses: turn.guesses.map(({ promptId, counted }) => ({
      ...promptOf(promptId),
      counted,
    })),
  };
}

/** Builds what one viewer may see. Contributors stay anonymous to everyone. */
export function view(state: State, viewer: Actor): View {
  const scores = scoreTeams(state);
  const turn = state.turns.at(-1);
  const round = currentRound(state) ?? ROUND_COUNT - 1;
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
          openedAt: turn.openedAt,
          deadlineAt: turn.deadlineAt,
          closeReason: turn.closeReason,
          points: scoreTurn(turn),
        }
      : null,
    next: state.phase === "WAITING" ? nextTurn(state) : null,
    // By ID alone, so no host or shared screen can ever receive it.
    secret: turn?.performerId === viewer.id ? viewSecret(state, turn) : null,
    scores,
    roundScores: Array.from({ length: ROUND_COUNT }, (_, index) =>
      scoreTeams(state, index)
    ),
    ranks: finished ? rank(scores) : null,
    names: finished ? state.prompts.map(({ text }) => text) : null,
  };
}
