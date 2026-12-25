import type { ErrorCode, ErrorDetails } from "../../types/protocol.ts";

export class GameError extends Error {
  readonly code: ErrorCode;
  readonly details: ErrorDetails | undefined;

  constructor(code: ErrorCode, details?: ErrorDetails) {
    super(code);
    this.name = "GameError";
    this.code = code;
    this.details = details;
  }
}
