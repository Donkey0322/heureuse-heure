import type { Actor, Context, GameDefinition } from "../../../types/game.ts";
import { GameError } from "../error.ts";
import {
  type Command,
  commandSchema,
  parts,
  type Settings,
  settingsSchema,
} from "./commands.ts";
import { sceneCapacity, scenesNeeded } from "./capacity.ts";
import { MIN_TEAM_SIZE, TEAM_COUNT } from "./limits.ts";
import { buildScenes, groupByContributor } from "./scenes.ts";
import type { Phase, State, Turn } from "./state.ts";
import { view, type View } from "./view.ts";

type CommandOf<Type extends Command["type"]> = Extract<Command, { type: Type }>;

function requireHost(actor: Actor) {
  if (actor.role !== "host") throw new GameError("FORBIDDEN");
}

function requirePhase(state: State, ...phases: Phase[]) {
  if (!phases.includes(state.phase)) {
    throw new GameError("WRONG_PHASE", { phase: state.phase });
  }
}

/** Checked before the phase, so that an outdated screen is told to refresh. */
function requireVersion(state: State, expected: number) {
  if (state.version !== expected) {
    throw new GameError("STALE_VERSION", { version: state.version });
  }
}

function enter(state: State, phase: Phase) {
  state.phase = phase;
  state.version += 1;
}

const currentTurn = (state: State): Turn => state.turns.at(-1)!;

/** Returns the current turn if it is the named one and still accepts input. */
function requireOpenTurn(state: State, turnId: string): Turn {
  const turn = state.turns.at(-1);
  if (state.phase !== "ACTIVE" || turn?.id !== turnId) {
    throw new GameError("TURN_CLOSED");
  }
  return turn;
}

function requireScene(turn: Turn, revision: number) {
  if (turn.sceneRevision !== revision) {
    throw new GameError("STALE_SCENE", { sceneRevision: turn.sceneRevision });
  }
}

function closeTurn(
  state: State,
  at: number,
  reason: NonNullable<Turn["closeReason"]>
) {
  const turn = currentTurn(state);
  turn.closedAt = at;
  turn.closeReason = reason;
  enter(state, "REVIEW");
}

const promptKey = (text: string) =>
  text.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();

function configure(state: State, command: CommandOf<"fishbowl.configure">) {
  requireVersion(state, command.expectedVersion);
  requirePhase(state, "LOBBY", "COLLECTING");
  const used = Math.max(0, ...state.submissions.map(({ slot }) => slot + 1));
  if (command.settings.maxPairs < used) {
    throw new GameError("INVALID_SETTINGS", { minimumMaxPairs: used });
  }
  state.settings = command.settings;
  state.version += 1;
}

function lockRoster(
  state: State,
  command: CommandOf<"fishbowl.lockRoster">,
  context: Context
) {
  requireVersion(state, command.expectedVersion);
  requirePhase(state, "LOBBY");
  const ids = command.teams.flat();
  if (
    command.teams.some((team) => team.length < MIN_TEAM_SIZE) ||
    new Set(ids).size !== ids.length ||
    ids.some((id) => !context.players.includes(id))
  ) {
    throw new GameError("INVALID_TEAMS", { minimumTeamSize: MIN_TEAM_SIZE });
  }
  state.teams = command.teams;
  enter(state, "COLLECTING");
}

function submit(
  state: State,
  actor: Actor,
  command: CommandOf<"fishbowl.submit">
) {
  if (!state.teams.flat().includes(actor.id)) throw new GameError("FORBIDDEN");
  requirePhase(state, "COLLECTING");
  if (command.slot >= state.settings.maxPairs) {
    throw new GameError("QUOTA_EXCEEDED", { maxPairs: state.settings.maxPairs });
  }
  const existing = state.submissions.find(
    ({ contributorId, slot }) =>
      contributorId === actor.id && slot === command.slot
  );
  const revision = existing?.revision ?? 0;
  if (revision !== command.expectedRevision) {
    throw new GameError("STALE_REVISION", { revision });
  }
  for (const part of parts) {
    const key = promptKey(command[part]);
    if (
      state.submissions.some(
        (other) => other !== existing && promptKey(other[part]) === key
      )
    ) {
      throw new GameError("DUPLICATE_PROMPT", { part });
    }
  }
  const submission = {
    contributorId: actor.id,
    slot: command.slot,
    revision: revision + 1,
    place: command.place,
    action: command.action,
  };
  if (existing) Object.assign(existing, submission);
  else state.submissions.push(submission);
}

function lockPool(
  state: State,
  command: CommandOf<"fishbowl.lockPool">,
  context: Context
) {
  requireVersion(state, command.expectedVersion);
  requirePhase(state, "COLLECTING");
  const turns = TEAM_COUNT * state.settings.turnsPerTeam;
  const needed = scenesNeeded(state.settings.turnsPerTeam);
  const available = sceneCapacity(
    groupByContributor(state.submissions).map((group) => group.length)
  );
  if (available < needed) {
    throw new GameError("INSUFFICIENT_PROMPTS", { needed, available });
  }
  state.scenes = buildScenes(state.submissions, needed, context.seed);
  state.schedule = state.scenes.slice(0, turns).map((scene, index) => {
    const team = index % TEAM_COUNT;
    const members = state.teams[team]!;
    const round = Math.floor(index / TEAM_COUNT);
    return {
      team,
      performerId: members[round % members.length]!,
      sceneId: scene.id,
    };
  });
  state.spares = state.scenes.slice(turns).map((scene) => scene.id);
  enter(state, "READY");
}

function advance(state: State, command: CommandOf<"fishbowl.advance">) {
  requireVersion(state, command.expectedVersion);
  requirePhase(state, "READY", "REVIEW");
  const next = state.schedule[state.turns.length];
  if (!next) {
    enter(state, "FINISHED");
    return;
  }
  state.turns.push({
    id: `turn-${state.turns.length + 1}`,
    ...next,
    sceneRevision: 1,
    retiredSceneIds: [],
    ready: false,
    openedAt: null,
    deadlineAt: null,
    closedAt: null,
    closeReason: null,
    credits: { place: null, action: null },
    corrections: [],
  });
  enter(state, "TURN_READY");
}

function substitute(state: State, command: CommandOf<"fishbowl.substitute">) {
  requireVersion(state, command.expectedVersion);
  requirePhase(state, "TURN_READY");
  const turn = currentTurn(state);
  if (!state.teams[turn.team]!.includes(command.performerId)) {
    throw new GameError("INVALID_TEAMS");
  }
  turn.performerId = command.performerId;
  turn.ready = false;
  state.version += 1;
}

function ready(
  state: State,
  actor: Actor,
  command: CommandOf<"fishbowl.ready">
) {
  requirePhase(state, "TURN_READY");
  const turn = currentTurn(state);
  if (turn.id !== command.turnId) throw new GameError("TURN_CLOSED");
  if (turn.performerId !== actor.id) throw new GameError("FORBIDDEN");
  turn.ready = true;
}

function start(
  state: State,
  command: CommandOf<"fishbowl.start">,
  context: Context
) {
  requireVersion(state, command.expectedVersion);
  requirePhase(state, "TURN_READY");
  const turn = currentTurn(state);
  if (!turn.ready) throw new GameError("NOT_READY");
  turn.openedAt = context.now;
  turn.deadlineAt = context.now + state.settings.turnSeconds * 1000;
  enter(state, "ACTIVE");
}

function credit(
  state: State,
  command: CommandOf<"fishbowl.credit">,
  context: Context
) {
  const turn = requireOpenTurn(state, command.turnId);
  requireScene(turn, command.sceneRevision);
  if (turn.credits[command.part]) throw new GameError("ALREADY_CREDITED");
  turn.credits[command.part] = { acceptedAt: context.now, revoked: false };
  if (parts.every((part) => turn.credits[part])) {
    closeTurn(state, context.now, "complete");
  }
}

function pass(state: State, actor: Actor, command: CommandOf<"fishbowl.pass">) {
  const turn = requireOpenTurn(state, command.turnId);
  if (turn.performerId !== actor.id) throw new GameError("FORBIDDEN");
  requireScene(turn, command.sceneRevision);
  const spare = state.spares[turn.team];
  if (!spare || parts.some((part) => turn.credits[part])) {
    throw new GameError("PASS_UNAVAILABLE");
  }
  turn.retiredSceneIds.push(turn.sceneId);
  turn.sceneId = spare;
  turn.sceneRevision += 1;
  state.spares[turn.team] = null;
}

function correct(
  state: State,
  command: CommandOf<"fishbowl.correct">,
  context: Context
) {
  requireVersion(state, command.expectedVersion);
  requirePhase(state, "REVIEW");
  const turn = currentTurn(state);
  if (turn.id !== command.turnId) throw new GameError("TURN_CLOSED");
  const { part, credited, reason } = command;
  const existing = turn.credits[part];
  // Restoring a revoked credit keeps the time at which it was first accepted.
  if (existing) existing.revoked = !credited;
  else if (credited) turn.credits[part] = { acceptedAt: null, revoked: false };
  turn.corrections.push({ part, credited, reason, at: context.now });
  state.version += 1;
}

function dispatch(
  state: State,
  actor: Actor,
  command: Command,
  context: Context
) {
  switch (command.type) {
    case "fishbowl.submit":
      return submit(state, actor, command);
    case "fishbowl.ready":
      return ready(state, actor, command);
    case "fishbowl.pass":
      return pass(state, actor, command);
  }
  requireHost(actor);
  switch (command.type) {
    case "fishbowl.configure":
      return configure(state, command);
    case "fishbowl.lockRoster":
      return lockRoster(state, command, context);
    case "fishbowl.lockPool":
      return lockPool(state, command, context);
    case "fishbowl.advance":
      return advance(state, command);
    case "fishbowl.substitute":
      return substitute(state, command);
    case "fishbowl.start":
      return start(state, command, context);
    case "fishbowl.credit":
      return credit(state, command, context);
    case "fishbowl.close":
      requireOpenTurn(state, command.turnId);
      return closeTurn(state, context.now, "host");
    case "fishbowl.correct":
      return correct(state, command, context);
  }
}

function dueDeadline(state: State): number | null {
  return state.phase === "ACTIVE" ? currentTurn(state).deadlineAt : null;
}

function reconcile(state: State, now: number): State {
  const deadline = dueDeadline(state);
  if (deadline === null || now < deadline) return state;
  const next = structuredClone(state);
  closeTurn(next, deadline, "deadline");
  return next;
}

export const fishbowl: GameDefinition<State, Settings, Command, View> = {
  id: "fishbowl",
  rulesVersion: 1,

  parseSettings(input) {
    const result = settingsSchema.safeParse(input ?? {});
    if (!result.success) throw new GameError("INVALID_SETTINGS");
    return result.data;
  },

  parseCommand(input) {
    const result = commandSchema.safeParse(input);
    if (!result.success) throw new GameError("INVALID_COMMAND");
    return result.data;
  },

  init: (settings) => ({
    phase: "LOBBY",
    version: 1,
    settings,
    teams: [],
    submissions: [],
    scenes: [],
    schedule: [],
    spares: [],
    turns: [],
  }),

  apply(state, actor, command, context) {
    // Reconciling first means that no command can slip past a deadline.
    const next = structuredClone(reconcile(state, context.now));
    dispatch(next, actor, command, context);
    return next;
  },

  reconcile,

  status: (state) => ({
    phase: state.phase,
    version: state.version,
    deadline: dueDeadline(state),
    finished: state.phase === "FINISHED",
  }),

  view,
};
