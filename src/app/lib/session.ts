/**
 * Session tokens are saved before the request that registers them. If the
 * response is lost, or the page reloads, the same token finds the same room.
 */
export type HostSession = { token: string; created: boolean };
export type GuestSession = { token: string; nickname: string; joined: boolean };

// Not crypto.randomUUID, which browsers disable on plain http:// addresses
// such as a computer's LAN address during development.
function randomBase64Url(bytes: number): string {
  const values = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...values))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

export const newToken = () => randomBase64Url(32);
export const newRequestId = () => randomBase64Url(16);

const HOST_KEY = "heureuse:host";
const guestKey = (pin: string) => `heureuse:guest:${pin}`;

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
}

const write = (key: string, value: unknown) =>
  localStorage.setItem(key, JSON.stringify(value));

export const readHost = () => read<HostSession>(HOST_KEY);
export const saveHost = (session: HostSession) => write(HOST_KEY, session);
export const clearHost = () => localStorage.removeItem(HOST_KEY);

/** The host's team changes for the latest match, until the server has them. */
type DraftTeams = { matchId: string; teams: string[][] };
const TEAMS_KEY = "heureuse:teams";
export function readTeams(matchId: string): string[][] {
  const draft = read<DraftTeams>(TEAMS_KEY);
  return draft?.matchId === matchId ? draft.teams : [];
}
export const saveTeams = (draft: DraftTeams) => write(TEAMS_KEY, draft);

export const readGuest = (pin: string) => read<GuestSession>(guestKey(pin));
export const saveGuest = (pin: string, session: GuestSession) =>
  write(guestKey(pin), session);
export const clearGuest = (pin: string) =>
  localStorage.removeItem(guestKey(pin));
