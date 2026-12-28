/**
 * Session tokens are saved before the request that registers them. If the
 * response is lost, or the page reloads, the same token finds the same room.
 */
export type HostSession = { token: string };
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

const hostKey = (pin: string) => `heureuse:host:${pin}`;
/** The PIN of the room that this browser opened last. */
const LATEST_HOST_KEY = "heureuse:host:latest";
/** The token of an attempt to open a room that has no answer yet. */
const NEW_HOST_KEY = "heureuse:host:new";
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

/**
 * The token for opening a room. It stays the same until an answer arrives, so
 * trying again returns the room that a lost answer may already have opened.
 */
export function tokenForNewRoom(): string {
  const token = read<string>(NEW_HOST_KEY) ?? newToken();
  write(NEW_HOST_KEY, token);
  return token;
}
/** Whether this could be the PIN of a room, open or not. */
export const isPin = (pin: string) => /^\d{6}$/.test(pin);

export const readHost = (pin: string) => read<HostSession>(hostKey(pin));
export const readLatestHost = () => read<string>(LATEST_HOST_KEY);
export function saveHost(pin: string, session: HostSession) {
  write(hostKey(pin), session);
  write(LATEST_HOST_KEY, pin);
  localStorage.removeItem(NEW_HOST_KEY);
}
export function clearHost(pin: string) {
  localStorage.removeItem(hostKey(pin));
  if (readLatestHost() === pin) localStorage.removeItem(LATEST_HOST_KEY);
}

/** How the host last arranged the teams. The next match starts from it. */
const teamsKey = (roomId: string) => `heureuse:teams:${roomId}`;
export const readTeams = (roomId: string) =>
  read<string[][]>(teamsKey(roomId)) ?? [];
export const saveTeams = (roomId: string, teams: string[][]) =>
  write(teamsKey(roomId), teams);

/** The PIN of the room that this browser joined last. */
const LATEST_GUEST_KEY = "heureuse:guest:latest";
export const readLatestGuest = () => read<string>(LATEST_GUEST_KEY);
export const readGuest = (pin: string) => read<GuestSession>(guestKey(pin));
export function saveGuest(pin: string, session: GuestSession) {
  write(guestKey(pin), session);
  if (session.joined) write(LATEST_GUEST_KEY, pin);
}
export function clearGuest(pin: string) {
  localStorage.removeItem(guestKey(pin));
  if (readLatestGuest() === pin) localStorage.removeItem(LATEST_GUEST_KEY);
}
