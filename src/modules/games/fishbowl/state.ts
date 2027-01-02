import type { Settings } from "./commands.ts";

export type Phase =
  | "LOBBY"
  | "COLLECTING"
  /** Between turns, until the next clue giver starts the clock. */
  | "WAITING"
  | "ACTIVE"
  | "FINISHED";

export type Submission = {
  contributorId: string;
  slot: number;
  revision: number;
  text: string;
};

export type Prompt = { id: string; text: string };

export type Guess = {
  promptId: string;
  at: number;
  /** False once the clue giver took back a mistaken tap. */
  counted: boolean;
};

export type Turn = {
  id: string;
  round: number;
  team: number;
  performerId: string;
  /** Goes on with the time that the turn before it had left. */
  resumed: boolean;
  openedAt: number;
  deadlineAt: number;
  closedAt: number | null;
  closeReason: "deadline" | "empty" | null;
  /** Names still to be guessed. See `shownPrompts` for the one on screen. */
  queue: string[];
  /** The one name set aside. It must be guessed before the next skip. */
  skipped: string | null;
  /** Whether the clue giver went back to the skipped name. */
  returned: boolean;
  guesses: Guess[];
};

export type State = {
  phase: Phase;
  version: number;
  settings: Settings;
  teams: string[][];
  submissions: Submission[];
  /** The names in the bowl, fixed when the game starts. */
  prompts: Prompt[];
  /** Turns started so far. */
  turns: Turn[];
  /** Replaces the next clue giver, for example because they are away. */
  substituteId: string | null;
};
