export const teamNames = ["A 隊", "B 隊"];

/** Keeps everyone where they are, and adds newcomers to the smaller team. */
export function placeGuests(
  teams: readonly string[][],
  guestIds: readonly string[]
): string[][] {
  const next = teamNames.map((_, index) =>
    (teams[index] ?? []).filter((id) => guestIds.includes(id))
  );
  for (const id of guestIds) {
    if (next.some((team) => team.includes(id))) continue;
    next.reduce((a, b) => (b.length < a.length ? b : a)).push(id);
  }
  return next;
}

/** Moves one guest to the other team. */
export const switchTeam = (teams: readonly string[][], guestId: string) =>
  teams.map((team) =>
    team.includes(guestId)
      ? team.filter((id) => id !== guestId)
      : [...team, guestId]
  );
