import { z } from "zod";
import { countCharacters } from "../../../utils/text.ts";

const id = z.string().min(1).max(64);
const version = z.int().nonnegative();

const promptText = z
  .string()
  .trim()
  .min(1)
  .refine((text) => countCharacters(text) <= 40)
  .refine((text) => !/\p{Cc}/u.test(text));

export const part = z.enum(["place", "action"]);
export type Part = z.infer<typeof part>;
export const parts = part.options;

export const settingsSchema = z.strictObject({
  /** Most place-and-action pairs that one participant may submit. */
  maxPairs: z.int().min(1).max(5).default(1),
  turnSeconds: z.int().min(15).max(180).default(45),
  turnsPerTeam: z.int().min(1).max(10).default(2),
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
