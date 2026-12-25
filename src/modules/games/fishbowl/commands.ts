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

export const part = z.enum(["place", "action"]);
export type Part = z.infer<typeof part>;
export const parts = part.options;

const limited = (limits: { min: number; max: number; default: number }) =>
  z.int().min(limits.min).max(limits.max).default(limits.default);

export const settingsSchema = z.strictObject({
  maxPairs: limited(settingsLimits.maxPairs),
  turnSeconds: limited(settingsLimits.turnSeconds),
  turnsPerTeam: limited(settingsLimits.turnsPerTeam),
});
export type Settings = z.infer<typeof settingsSchema>;

export const commandSchema = z.discriminatedUnion("type", [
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
    type: z.literal("fishbowl.submit"),
    slot: z.int().nonnegative(),
    /** Revision being replaced, or 0 for a new pair. */
    expectedRevision: version,
    place: promptText,
    action: promptText,
  }),
  z.strictObject({
    type: z.literal("fishbowl.lockPool"),
    expectedVersion: version,
  }),
  z.strictObject({
    type: z.literal("fishbowl.advance"),
    expectedVersion: version,
  }),
  z.strictObject({
    type: z.literal("fishbowl.substitute"),
    expectedVersion: version,
    performerId: id,
  }),
  z.strictObject({ type: z.literal("fishbowl.ready"), turnId: id }),
  z.strictObject({
    type: z.literal("fishbowl.start"),
    expectedVersion: version,
  }),
  z.strictObject({
    type: z.literal("fishbowl.credit"),
    turnId: id,
    sceneRevision: version,
    part,
  }),
  z.strictObject({
    type: z.literal("fishbowl.pass"),
    turnId: id,
    sceneRevision: version,
  }),
  z.strictObject({ type: z.literal("fishbowl.close"), turnId: id }),
  z.strictObject({
    type: z.literal("fishbowl.correct"),
    expectedVersion: version,
    turnId: id,
    part,
    credited: z.boolean(),
    reason: z.string().trim().min(1).max(200),
  }),
]);
export type Command = z.infer<typeof commandSchema>;
