import type { ErrorCode } from "../../types/protocol.ts";
import type { CreatedRoom, JoinedRoom } from "../../types/room.ts";

/** Empty when the API shares this page's origin, as in development. */
export const API_URL: string = (import.meta.env.VITE_API_URL ?? "").replace(
  /\/$/,
  ""
);

/**
 * Free hosting stops an idle server and takes about a minute to start it.
 * Resolves once the server answers, or when waiting longer is pointless.
 */
export async function wakeServer() {
  if (!API_URL) return;
  await fetch(`${API_URL}/api/health`, {
    signal: AbortSignal.timeout(90_000),
  }).catch(() => undefined);
}

export class ApiError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode) {
    super(code);
    this.code = code;
  }
}

async function post<T>(path: string, body: unknown): Promise<T> {
  let response: Response;
  let result: unknown;
  try {
    response = await fetch(API_URL + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    result = await response.json();
  } catch {
    throw new ApiError("UNAVAILABLE");
  }
  if (!response.ok) {
    throw new ApiError((result as { code: ErrorCode }).code ?? "UNAVAILABLE");
  }
  return result as T;
}

export async function createRoom(request: {
  gameId: string;
  settings: unknown;
  hostToken: string;
}) {
  // The host is the first to arrive. Guests find the server awake.
  await wakeServer();
  return post<CreatedRoom>("/api/rooms", request);
}

/** Fails unless a new guest could join the room with this PIN. */
export const findRoom = (pin: string) =>
  post<{ pin: string }>("/api/rooms/find", { pin });

export const joinRoom = (request: {
  pin: string;
  nickname: string;
  token: string;
}) => post<JoinedRoom>("/api/rooms/join", request);

/** Repeating the call for the same finished match returns the same new one. */
export const startNextMatch = (request: {
  token: string;
  finishedMatchId: string;
  gameId: string;
  settings: unknown;
}) => post<{ matchId: string }>("/api/rooms/next-match", request);

/** Ends the room for everyone. */
export const closeRoom = (request: { token: string }) =>
  post<{ roomId: string }>("/api/rooms/close", request);

export const errorCodeOf = (error: unknown): ErrorCode =>
  error instanceof ApiError ? error.code : "UNAVAILABLE";
