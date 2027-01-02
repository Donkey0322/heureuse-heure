/** Bounds and defaults for the host's settings, shared by the form and server. */
export const settingsLimits = {
  /** Most names that one participant may submit. */
  maxPrompts: { min: 1, max: 10, default: 5 },
  turnSeconds: { min: 15, max: 180, default: 45 },
} as const;

/** Every round plays the same names: describe, one word, act out. */
export const ROUND_COUNT = 3;

export const TEAM_COUNT = 2;
export const MIN_TEAM_SIZE = 2;
export const MAX_PROMPT_CHARACTERS = 40;

/** With fewer names than players, a round could end before everyone's turn. */
export const promptsNeeded = (players: number) => players;

/**
 * How long the server still accepts input after the deadline. Screens stop at
 * the deadline itself. This only covers the journey of a tap made just before.
 */
export const GRACE_MS = 1000;

/** With less than this left, a turn that emptied the bowl does not go on. */
export const MIN_REST_MS = 1000;
