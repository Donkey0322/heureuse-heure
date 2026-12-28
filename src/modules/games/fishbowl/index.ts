import type { Actor, Context, GameDefinition } from "../../../types/game.ts";
import { createRandom, shuffle } from "../../../utils/random.ts";
import { tidySpaces } from "../../../utils/text.ts";
import { GameError } from "../error.ts";
import {
  type Command,
  commandSchema,
  type Settings,
  settingsSchema,
} from "./commands.ts";
import { GRACE_MS, MIN_TEAM_SIZE, promptsNeeded } from "./limits.ts";
import {
  currentRound,
  nextTurn,
  promptsLeft,
  shownPrompts,
} from "./progress.ts";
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

/**
 * Returns the current turn if it is the named one, belongs to this clue giver,
 * still accepts input and shows the named prompt.
 */
function requireShownPrompt(
  state: State,
  actor: Actor,
  { turnId, promptId }: { turnId: string; promptId: string }
): Turn {
  const turn = state.turns.at(-1);
  if (state.phase !== "ACTIVE" || turn?.id !== turnId) {
    throw new GameError("TURN_CLOSED");
  }
  if (turn.performerId !== actor.id) throw new GameError("FORBIDDEN");
  if (shownPrompts(turn).shown !== promptId) throw new GameError("STALE_PROMPT");
  return turn;
}

function closeTurn(
  state: State,
  at: number,
  reason: NonNullable<Turn["closeReason"]>
) {
  const turn = state.turns.at(-1)!;
  turn.closedAt = at;
  turn.closeReason = reason;
  settle(state);
}

/** Between turns, the game is over exactly when no round has names left. */
const settle = (state: State) =>
  enter(state, currentRound(state) === null ? "FINISHED" : "WAITING");

const promptKey = (text: string) =>
  tidySpaces(text.normalize("NFKC")).toLowerCase();

function configure(state: State, command: CommandOf<"fishbowl.configure">) {
  requireVersion(state, command.expectedVersion);
  requirePhase(state, "LOBBY", "COLLECTING");
  const used = Math.max(0, ...state.submissions.map(({ slot }) => slot + 1));
  if (command.settings.maxPrompts < used) {
    throw new GameError("INVALID_SETTINGS", { minimumMaxPrompts: used });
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
  const { maxPrompts } = state.settings;
  if (command.slot >= maxPrompts) {
    throw new GameError("QUOTA_EXCEEDED", { maxPrompts });
  }
  const existing = state.submissions.find(
    ({ contributorId, slot }) =>
      contributorId === actor.id && slot === command.slot
  );
  const revision = existing?.revision ?? 0;
  if (revision !== command.expectedRevision) {
    throw new GameError("STALE_REVISION", { revision });
  }
  const key = promptKey(command.text);
  if (
    state.submissions.some(
      (other) => other !== existing && promptKey(other.text) === key
    )
  ) {
    throw new GameError("DUPLICATE_PROMPT");
  }
  const submission = {
    contributorId: actor.id,
    slot: command.slot,
    revision: revision + 1,
    text: command.text,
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
  const needed = promptsNeeded(state.teams.flat().length);
  const available = state.submissions.length;
  if (available < needed) {
    throw new GameError("INSUFFICIENT_PROMPTS", { needed, available });
  }
  // Shuffled first, so that neither the IDs nor the final list follow the
  // order in which people wrote.
  state.prompts = shuffle(state.submissions, createRandom(context.seed)).map(
    ({ text }, index) => ({ id: `prompt-${index + 1}`, text })
  );
  enter(state, "WAITING");
}

function substitute(state: State, command: CommandOf<"fishbowl.substitute">) {
  requireVersion(state, command.expectedVersion);
  requirePhase(state, "WAITING");
  if (!state.teams[nextTurn(state)!.team]!.includes(command.performerId)) {
    throw new GameError("INVALID_TEAMS");
  }
  state.substituteId = command.performerId;
  state.version += 1;
}

function start(
  state: State,
  actor: Actor,
  command: CommandOf<"fishbowl.start">,
  context: Context
) {
  requireVersion(state, command.expectedVersion);
  requirePhase(state, "WAITING");
  const next = nextTurn(state)!;
  if (next.performerId !== actor.id) throw new GameError("FORBIDDEN");
  state.turns.push({
    id: `turn-${state.turns.length + 1}`,
    ...next,
    openedAt: context.now,
    deadlineAt: context.now + state.settings.turnSeconds * 1000,
    closedAt: null,
    closeReason: null,
    // Drawn again each time, so a name that was put back can come up anywhere.
    queue: shuffle(
      promptsLeft(state, next.round).map(({ id }) => id),
      createRandom(context.seed)
    ),
    skipped: null,
    returned: false,
    guesses: [],
  });
  state.substituteId = null;
  enter(state, "ACTIVE");
}

function guess(
  state: State,
  actor: Actor,
  command: CommandOf<"fishbowl.guess">,
  context: Context
) {
  const turn = requireShownPrompt(state, actor, command);
  turn.queue = turn.queue.filter((id) => id !== command.promptId);
  turn.guesses.push({
    promptId: command.promptId,
    at: context.now,
    counted: true,
  });
  if (command.promptId === turn.skipped) {
    turn.skipped = null;
    turn.returned = false;
  }
  if (turn.queue.length === 0) closeTurn(state, context.now, "empty");
}

function skip(state: State, actor: Actor, command: CommandOf<"fishbowl.skip">) {
  const turn = requireShownPrompt(state, actor, command);
  if (turn.skipped !== null || turn.queue.length < 2) {
    throw new GameError("SKIP_UNAVAILABLE");
  }
  turn.skipped = command.promptId;
}

function switchPrompt(
  state: State,
  actor: Actor,
  command: CommandOf<"fishbowl.switch">
) {
  const turn = requireShownPrompt(state, actor, command);
  if (!shownPrompts(turn).other) throw new GameError("SKIP_UNAVAILABLE");
  turn.returned = !turn.returned;
}

/**
 * Takes back a mistaken tap, or restores it. Only the latest turn can change,
 * and only until the next one starts. A name that no longer counts returns to
 * the bowl, which may also reopen a round or a game that seemed over.
 */
function recount(
  state: State,
  actor: Actor,
  command: CommandOf<"fishbowl.recount">
) {
  const turn = state.turns.at(-1);
  requirePhase(state, "WAITING", "FINISHED");
  if (turn?.id !== command.turnId) throw new GameError("TURN_CLOSED");
  if (turn.performerId !== actor.id) throw new GameError("FORBIDDEN");
  const guess = turn.guesses.find(
    ({ promptId }) => promptId === command.promptId
  );
  if (!guess) throw new GameError("STALE_PROMPT");
  guess.counted = command.counted;
  settle(state);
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
    case "fishbowl.start":
      return start(state, actor, command, context);
    case "fishbowl.guess":
      return guess(state, actor, command, context);
    case "fishbowl.skip":
      return skip(state, actor, command);
    case "fishbowl.switch":
      return switchPrompt(state, actor, command);
    case "fishbowl.recount":
      return recount(state, actor, command);
  }
  requireHost(actor);
  switch (command.type) {
    case "fishbowl.configure":
      return configure(state, command);
    case "fishbowl.lockRoster":
      return lockRoster(state, command, context);
    case "fishbowl.lockPool":
      return lockPool(state, command, context);
    case "fishbowl.substitute":
      return substitute(state, command);
  }
}

function dueDeadline(state: State): number | null {
  return state.phase === "ACTIVE"
    ? state.turns.at(-1)!.deadlineAt + GRACE_MS
    : null;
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
  rulesVersion: 3,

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
    prompts: [],
    turns: [],
    substituteId: null,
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
