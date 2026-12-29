export type Role = "host" | "player" | "display";
export type Actor = { id: string; role: Role };

/** Everything a rule may depend on besides the state and the command. */
export type Context = {
  /** Authoritative time in epoch milliseconds. */
  now: number;
  /** Source of randomness, recorded so that a match can be replayed. */
  seed: string;
  /** Guests currently in the room, in join order. */
  players: readonly string[];
};

/** What the room service needs to know about any game's state. */
export type Status = {
  phase: string;
  /** Changes whenever the controls a host sees change. */
  version: number;
  /** When `reconcile` next has work to do. */
  deadline: number | null;
  finished: boolean;
  /** Whether guests can still be removed, as the match does not need any yet. */
  gathering: boolean;
};

/**
 * A game's rules. Every method is pure: it reads no clock, storage or random
 * source, and leaves its arguments unchanged.
 */
export interface GameDefinition<State, Settings, Command, View> {
  readonly id: string;
  readonly rulesVersion: number;
  parseSettings(input: unknown): Settings;
  parseCommand(input: unknown): Command;
  init(settings: Settings): State;
  /** Applies one command, or throws a GameError. */
  apply(state: State, actor: Actor, command: Command, context: Context): State;
  /** Applies overdue deadlines. Returns the same object if none is due. */
  reconcile(state: State, now: number): State;
  status(state: State): Status;
  view(state: State, viewer: Actor): View;
}

export type AnyGame = GameDefinition<unknown, unknown, unknown, unknown>;

/** One entry in a match's append-only log. */
export type MatchEvent =
  | { kind: "deadline"; now: number }
  | { kind: "command"; actor: Actor; command: unknown; context: Context };
