/**
 * Session tokens are saved before the request that registers them. If the
 * response is lost, or the page reloads, the same token finds the same room.
 */
export type HostSession = {
  token: string;
  created: boolean;
  /** The projector's own session, once the host asked for one. */
  display?: { token: string; created: boolean };
};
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

// Per tab, so that one computer can show several rooms.
const DISPLAY_KEY = "heureuse:display";
export const readDisplay = () => sessionStorage.getItem(DISPLAY_KEY);
export const saveDisplay = (token: string) =>
  sessionStorage.setItem(DISPLAY_KEY, token);

/** How the host last arranged the teams. The next match starts from it. */
type ArrangedTeams = { roomId: string; teams: string[][] };
const TEAMS_KEY = "heureuse:teams";
export function readTeams(roomId: string): string[][] {
  const saved = read<ArrangedTeams>(TEAMS_KEY);
  return saved?.roomId === roomId ? saved.teams : [];
}
export const saveTeams = (arranged: ArrangedTeams) =>
  write(TEAMS_KEY, arranged);

export const readGuest = (pin: string) => read<GuestSession>(guestKey(pin));
export const saveGuest = (pin: string, session: GuestSession) =>
  write(guestKey(pin), session);
export const clearGuest = (pin: string) =>
  localStorage.removeItem(guestKey(pin));
