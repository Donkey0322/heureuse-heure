import { afterEach, describe, expect, it, vi } from "vitest";

import { en } from "@/app/texts/en";
import { zh } from "@/app/texts/zh";

const openAt = async (pathname: string) => {
  vi.resetModules();
  vi.stubGlobal("window", { location: { pathname } });
  return import("@/app/lib/language");
};
afterEach(() => vi.unstubAllGlobals());

describe("the language of an address", () => {
  it("is Chinese below /zh only", async () => {
    for (const path of ["/zh", "/zh/", "/zh/r/123456"])
      expect((await openAt(path)).chinese).toBe(true);
    for (const path of ["/", "/r/123456", "/zhou"])
      expect((await openAt(path)).chinese).toBe(false);
  });

  it("stays the same from page to page", async () => {
    for (const start of ["/", "/zh"]) {
      const { addressOf, pageAt } = await openAt(start);
      for (const page of ["/", "/new/fishbowl", "/r/123456"])
        expect(pageAt(addressOf(page))).toBe(page);
      expect(addressOf("/")).toBe(start);
    }
  });
});

/** Every fixed text with its place. */
function textsOf(value: unknown, path = ""): [string, string][] {
  if (typeof value === "string") return [[path, value]];
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, each]) =>
    textsOf(each, `${path}.${key}`)
  );
}

it("leaves no English in the Chinese texts", () => {
  const english = new Map(textsOf(en));
  const same = textsOf(zh).filter(([path, each]) => english.get(path) === each);
  expect(same).toEqual([]);
});
