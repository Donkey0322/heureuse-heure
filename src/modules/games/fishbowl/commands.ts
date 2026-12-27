import { z } from "zod";
import { countCharacters } from "../../../utils/text.ts";
import { MAX_PROMPT_CHARACTERS, settingsLimits } from "./limits.ts";

const id = z.string().min(1).max(64);
const version = z.int().nonnegative();

const promptText = z
  .string()
  .trim()
  .min(1)
  .refine((text) => countCharacters(text) <= MAX_PROMPT_CHARACTERS)
  .refine((text) => !/\p{Cc}/u.test(text));

const limited = (limits: { min: number; max: number; default: number }) =>
  z.int().min(limits.min).max(limits.max).default(limits.default);

export const settingsSchema = z.strictObject({
  maxPrompts: limited(settingsLimits.maxPrompts),
  turnSeconds: limited(settingsLimits.turnSeconds),
});
export type Settings = z.infer<typeof settingsSchema>;

export const commandSchema = z.discriminatedUnion("type", [
  // From the host, who sets up the room.
  z.strictObject({
    type: z.literal("fishbowl.configure"),
    expectedVersion: version,
    settings: settingsSchema,
  }),
  z.strictObject({
    type: z.literal("fishbowl.lockRoster"),
    expectedVersion: version,
    teams: z.tuple([z.array(id).max(50), z.array(id).max(50)]),
  }),
  z.strictObject({
    type: z.literal("fishbowl.lockPool"),
    expectedVersion: version,
  }),
  z.strictObject({
    type: z.literal("fishbowl.substitute"),
    expectedVersion: version,
    performerId: id,
  }),
  // From a player.
  z.strictObject({
    type: z.literal("fishbowl.submit"),
    slot: z.int().nonnegative(),
    /** Revision being replaced, or 0 for a new name. */
    expectedRevision: version,
    text: promptText,
  }),
  // From the clue giver. A guess, a skip and a switch name the prompt they saw,
  // so that a second tap cannot act on the next one.
  z.strictObject({
    type: z.literal("fishbowl.start"),
    expectedVersion: version,
  }),
  z.strictObject({
    type: z.literal("fishbowl.guess"),
    turnId: id,
    promptId: id,
  }),
  z.strictObject({
    type: z.literal("fishbowl.skip"),
    turnId: id,
    promptId: id,
  }),
  /** Changes between the skipped name and the one that replaced it. */
  z.strictObject({
    type: z.literal("fishbowl.switch"),
    turnId: id,
    promptId: id,
  }),
  z.strictObject({
    type: z.literal("fishbowl.recount"),
    turnId: id,
    promptId: id,
    counted: z.boolean(),
  }),
]);
export type Command = z.infer<typeof commandSchema>;
