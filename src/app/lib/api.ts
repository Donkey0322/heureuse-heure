import type { ErrorCode } from "@/types/protocol.ts";
import type { CreatedRoom, JoinedRoom } from "@/types/room.ts";

import { API_URL, serverAnswered, wakeServer } from "./server.ts";

export class ApiError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode) {
    super(code);
    this.code = code;
  }
}

async function post<T>(path: string, body: unknown): Promise<T> {
  if (!(await wakeServer())) throw new ApiError("UNAVAILABLE");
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
    serverAnswered();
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

/** Takes a guest out of the room, until the teams are fixed. */
export const removePlayer = (request: {
  token: string;
  participantId: string;
}) => post<{ participantId: string }>("/api/rooms/remove", request);

/** Ends the room for everyone. */
export const closeRoom = (request: { token: string }) =>
  post<{ roomId: string }>("/api/rooms/close", request);

export const errorCodeOf = (error: unknown): ErrorCode =>
  error instanceof ApiError ? error.code : "UNAVAILABLE";
