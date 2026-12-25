import type { errorCodes } from "../constants/errors.ts";

export type ErrorCode = (typeof errorCodes)[number];

export type ErrorDetails = Record<string, string | number>;

export type Accepted = {
  v: 2;
  status: "accepted";
  requestId: string;
  receiptId: string;
  matchId: string;
  /** Position of this command in the match's event log. */
  seq: number;
  /** Control version after the command. */
  version: number;
  acceptedAtMs: number;
};

export type Rejected = {
  v: 2;
  status: "rejected";
  requestId: string;
  code: ErrorCode;
  details?: ErrorDetails;
};

export type CommandResult = Accepted | Rejected;
