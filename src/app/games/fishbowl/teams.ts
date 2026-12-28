import { TEAM_COUNT } from "@/modules/games/fishbowl/limits.ts";

export const teamColors = ["#a31e56", "#00675e"] as const;

export const teamFills = ["var(--berry)", "var(--mint)"] as const;

/** Behind something to read or to tap. */
export const teamTints = teamFills.map(
  (color) => `color-mix(in srgb, ${color} 38%, white)`
);

/** Beside the color, for people who cannot tell the colors apart. */
export const teamIcons = ["★", "☁"] as const;

/** Keeps everyone where they are, and adds newcomers to the smaller team. */
export function placeGuests(
  teams: readonly string[][],
  guestIds: readonly string[]
): string[][] {
  const next = Array.from({ length: TEAM_COUNT }, (_, index) =>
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
