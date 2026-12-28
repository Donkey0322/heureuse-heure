import { z } from "zod";
import { MAX_NICKNAME_CHARACTERS } from "../../constants/room.ts";
import { countCharacters, tidySpaces } from "../../utils/text.ts";

const id = z.string().min(1).max(64);

/** What a person typed into a field of one line. */
export const typedLine = (maxCharacters: number) =>
  z
    .string()
    .trim()
    .refine((text) => !/\p{Cc}/u.test(text))
    .transform(tidySpaces)
    .refine((text) => text !== "" && countCharacters(text) <= maxCharacters);

/**
 * A secret that the device generates and stores before its first request. A
 * retry after a lost response therefore finds the same participant.
 */
export const sessionToken = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

/** The v2 command envelope. The selected game validates `command`. */
export const commandEnvelope = z.strictObject({
  v: z.literal(2),
  requestId: id,
  roomId: id,
  matchId: id,
  command: z.looseObject({ type: z.string() }),
});
export type CommandEnvelope = z.infer<typeof commandEnvelope>;

export const createRoomRequest = z.strictObject({
  gameId: id,
  settings: z.unknown().optional(),
  hostToken: sessionToken,
});
export type CreateRoomRequest = z.infer<typeof createRoomRequest>;

export const nextMatchRequest = z.strictObject({
  token: sessionToken,
  finishedMatchId: id,
  gameId: id,
  settings: z.unknown().optional(),
});

export const closeRoomRequest = z.strictObject({ token: sessionToken });

export const displayRequest = z.strictObject({
  token: sessionToken,
  displayToken: sessionToken,
});

const pin = z.string().regex(/^\d{6}$/);

export const findRoomRequest = z.strictObject({ pin });

export const joinRoomRequest = z.strictObject({
  pin,
  nickname: typedLine(MAX_NICKNAME_CHARACTERS),
  token: sessionToken,
});
export type JoinRoomRequest = z.infer<typeof joinRoomRequest>;
