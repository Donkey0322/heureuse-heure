import type { Actor } from "../../../types/game.ts";
import type { Settings } from "./commands.ts";
import { type Part, parts } from "./limits.ts";
import { rank, scoreTeams, scoreTurn } from "./scoring.ts";
import type { Correction, Phase, State, Turn } from "./state.ts";

type SceneText = Record<Part, string>;

export type TurnView = {
  id: string;
  number: number;
  team: number;
  performerId: string;
  ready: boolean;
  sceneRevision: number;
  openedAt: number | null;
  deadlineAt: number | null;
  closeReason: Turn["closeReason"];
  /** Which parts currently count towards the score. */
  credited: Record<Part, boolean>;
  points: number;
  corrections: Correction[];
  /** Text this viewer may read. A withheld part is absent. */
  scene: Partial<SceneText>;
};

export type View = {
  phase: Phase;
  version: number;
  settings: Settings;
  teams: string[][];
  submissionCounts: Record<string, number>;
  ownSubmissions: (SceneText & { slot: number; revision: number })[];
  totalTurns: number;
  passesLeft: number[];
  turns: TurnView[];
  scores: number[];
  /** Present once the match has finished. */
  ranks: number[] | null;
};

function viewTurn(state: State, turn: Turn, index: number, viewer: Actor) {
  const scene = state.scenes.find(({ id }) => id === turn.sceneId)!;
  const holdsSecret =
    viewer.role === "host" ||
    (viewer.role === "player" && viewer.id === turn.performerId);
  const isCredited = (part: Part) => {
    const credit = turn.credits[part];
    return credit !== null && !credit.revoked;
  };

  // Nobody sees the scene before the clock starts, and everybody does after
  // it stops. In between, the room sees only the parts already guessed.
  const visible = parts.filter(
    (part) =>
      turn.closedAt !== null ||
      (turn.openedAt !== null && (holdsSecret || isCredited(part)))
  );

  return {
    id: turn.id,
    number: index + 1,
    team: turn.team,
    performerId: turn.performerId,
    ready: turn.ready,
    sceneRevision: turn.sceneRevision,
    openedAt: turn.openedAt,
    deadlineAt: turn.deadlineAt,
    closeReason: turn.closeReason,
    credited: { place: isCredited("place"), action: isCredited("action") },
    points: scoreTurn(turn),
    corrections: turn.corrections,
    scene: Object.fromEntries(visible.map((part) => [part, scene[part]])),
  };
}

/** Builds what one viewer may see. Contributors stay anonymous to everyone. */
export function view(state: State, viewer: Actor): View {
  const scores = scoreTeams(state);
  const submissionCounts = Object.fromEntries(
    state.teams.flat().map((id) => [
      id,
      state.submissions.filter((s) => s.contributorId === id).length,
    ])
  );
  return {
    phase: state.phase,
    version: state.version,
    settings: state.settings,
    teams: state.teams,
    submissionCounts,
    ownSubmissions: state.submissions
      .filter((submission) => submission.contributorId === viewer.id)
      .map(({ slot, revision, place, action }) => ({
        slot,
        revision,
        place,
        action,
      })),
    totalTurns: state.schedule.length,
    passesLeft: state.spares.map((spare) => (spare ? 1 : 0)),
    turns: state.turns.map((turn, index) =>
      viewTurn(state, turn, index, viewer)
    ),
    scores,
    ranks: state.phase === "FINISHED" ? rank(scores) : null,
  };
}
