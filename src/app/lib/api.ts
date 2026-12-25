import type { ErrorCode } from "../../types/protocol.ts";
import type { CreatedRoom, JoinedRoom } from "../../types/room.ts";

/** Empty when the API shares this page's origin, as in development. */
export const API_URL: string = import.meta.env.VITE_API_URL ?? "";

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

export const createRoom = (request: {
  gameId: string;
  settings: unknown;
  hostToken: string;
}) => post<CreatedRoom>("/api/rooms", request);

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

export const addDisplay = (request: { token: string; displayToken: string }) =>
  post<{ participantId: string }>("/api/rooms/display", request);

export const errorCodeOf = (error: unknown): ErrorCode =>
  error instanceof ApiError ? error.code : "UNAVAILABLE";
