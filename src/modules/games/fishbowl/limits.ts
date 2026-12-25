/** Bounds and defaults for the host's settings, shared by the form and server. */
export const settingsLimits = {
  /** Most place-and-action pairs that one participant may submit. */
  maxPairs: { min: 1, max: 5, default: 1 },
  turnSeconds: { min: 15, max: 180, default: 45 },
  turnsPerTeam: { min: 1, max: 10, default: 2 },
} as const;

export const TEAM_COUNT = 2;
export const MIN_TEAM_SIZE = 2;
export const MAX_PROMPT_CHARACTERS = 40;
