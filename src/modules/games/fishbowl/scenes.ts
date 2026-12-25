import { createRandom, shuffle } from "../../../utils/random.ts";
import type { Scene, Submission } from "./state.ts";

function groupByContributor(submissions: readonly Submission[]) {
  const groups = new Map<string, Submission[]>();
  for (const submission of submissions) {
    const group = groups.get(submission.contributorId);
    if (group) group.push(submission);
    else groups.set(submission.contributorId, [submission]);
  }
  return [...groups.values()];
}

/**
 * Most scenes that can be built when each component is used once and the two
 * components of a scene come from different people.
 */
export function sceneCapacity(submissions: readonly Submission[]): number {
  const sizes = groupByContributor(submissions).map((group) => group.length);
  const largest = Math.max(0, ...sizes);
  return Math.min(submissions.length, 2 * (submissions.length - largest));
}

/** Builds `count` scenes. The caller checks `sceneCapacity` first. */
export function buildScenes(
  submissions: readonly Submission[],
  count: number,
  seed: string
): Scene[] {
  const random = createRandom(seed);
  // No one may supply more than half of the pairs, or some would have to be
  // matched with their own. Set the excess aside.
  const pairs = shuffle(groupByContributor(submissions), random).flatMap(
    (group) =>
      shuffle(group, random).slice(0, submissions.length - group.length)
  );
  // With each person's pairs adjacent, shifting by the largest group always
  // lands on someone else.
  const shift = Math.max(
    ...groupByContributor(pairs).map((group) => group.length)
  );
  const scenes = pairs.map((pair, index) => {
    const other = pairs[(index + shift) % pairs.length]!;
    return {
      place: pair.place,
      placeContributorId: pair.contributorId,
      action: other.action,
      actionContributorId: other.contributorId,
    };
  });
  return shuffle(scenes, random)
    .slice(0, count)
    .map((scene, index) => ({ id: `scene-${index + 1}`, ...scene }));
}
