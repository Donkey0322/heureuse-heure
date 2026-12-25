import { TEAM_COUNT } from "./limits.ts";

/** One scene for every turn, plus a spare for each team. */
export const scenesNeeded = (turnsPerTeam: number) =>
  TEAM_COUNT * (turnsPerTeam + 1);

/** Most turns per team that this many scenes allow. */
export const turnsAffordable = (scenes: number) =>
  Math.max(0, Math.floor(scenes / TEAM_COUNT) - 1);

/**
 * Most scenes that can be built when each component is used once and the two
 * components of a scene come from different people. Takes the number of pairs
 * that each person submitted.
 */
export function sceneCapacity(pairsPerPerson: readonly number[]): number {
  const total = pairsPerPerson.reduce((sum, pairs) => sum + pairs, 0);
  return Math.min(total, 2 * (total - Math.max(0, ...pairsPerPerson)));
}
