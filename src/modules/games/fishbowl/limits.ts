/** Bounds and defaults for the host's settings, shared by the form and server. */
export const settingsLimits = {
  /** Most place-and-action pairs that one participant may submit. */
  maxPairs: { min: 1, max: 5, default: 5 },
  turnSeconds: { min: 15, max: 180, default: 45 },
  turnsPerTeam: { min: 1, max: 10, default: 2 },
} as const;

/** What a team has to guess. */
export const parts = ["place", "action"] as const;
export type Part = (typeof parts)[number];

export const TEAM_COUNT = 2;
export const MIN_TEAM_SIZE = 2;
export const MAX_PROMPT_CHARACTERS = 40;
