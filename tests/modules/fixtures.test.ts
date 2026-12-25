import { describe, expect, it } from "vitest";
import { countCharacters } from "../../src/utils/text";
import fixture from "../fixtures/fishbowl-prompts.json";

// Limits from docs/FISHBOWL_SPEC.md, section 3.
const MIN_PARTICIPANTS = 4;
const MAX_LENGTH = 40;

const normalize = (text: string) => text.normalize("NFKC").trim().toLowerCase();

describe("fishbowl prompt fixture", () => {
  const { submissions } = fixture;

  it("has enough distinct contributors for two teams", () => {
    const contributors = new Set(submissions.map((s) => s.contributorId));
    expect(contributors.size).toBe(submissions.length);
    expect(contributors.size).toBeGreaterThanOrEqual(MIN_PARTICIPANTS);
  });

  it.each(["place", "action"] as const)("has valid, unique %s prompts", (key) => {
    const prompts = submissions.map((s) => normalize(s[key]));
    expect(new Set(prompts).size).toBe(prompts.length);
    for (const prompt of prompts) {
      expect(prompt).not.toBe("");
      expect(countCharacters(prompt)).toBeLessThanOrEqual(MAX_LENGTH);
    }
  });
});
