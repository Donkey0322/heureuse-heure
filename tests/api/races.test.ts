import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  codes,
  createTestDatabase,
  expectReplayMatches,
  Room,
} from "./harness.ts";

let test: Awaited<ReturnType<typeof createTestDatabase>>;
beforeAll(async () => {
  test = await createTestDatabase();
});
afterAll(() => test?.drop());

const prepared = async () => (await Room.open(test.database)).prepare();
const RACES = 25;

describe("races", () => {
  it("counts a name once when two taps arrive together", async () => {
    await Promise.all(
      Array.from({ length: RACES }, async () => {
        const room = await prepared();
        const { performer } = await room.startTurn();
        const shown = await room.shown(performer);
        const results = await Promise.all([
          room.send(performer, "guess", shown),
          room.send(performer, "guess", shown),
        ]);
        expect(codes(results)).toEqual(["STALE_PROMPT", "accepted"]);
        expect((await room.view()).scores).toEqual([1, 0]);
        await expectReplayMatches(room);
      })
    );
  });

  it("resolves a skip against a guess in either order", async () => {
    const outcomes = await Promise.all(
      Array.from({ length: RACES }, async (_, index) => {
        const room = await prepared();
        const { performer } = await room.startTurn();
        const shown = await room.shown(performer);
        const skip = () => room.send(performer, "skip", shown);
        const guess = () => room.send(performer, "guess", shown);
        const results = await Promise.all(
          index % 2 ? [skip(), guess()] : [guess(), skip()]
        );
        expect(codes(results)).toEqual(["STALE_PROMPT", "accepted"]);
        const { scores, prompts } = await room.view();
        const skipped = scores[0] === 0;
        expect(prompts.left).toBe(skipped ? 4 : 3);
        expect((await room.shown(performer)).promptId).not.toBe(shown.promptId);
        await expectReplayMatches(room);
        return skipped;
      })
    );
    expect(new Set(outcomes)).toEqual(new Set([true, false]));
  });

  it("starts one turn when the clue giver taps twice", async () => {
    const room = await prepared();
    const { next, version } = await room.view();
    const performer = room.tokens.get(next!.performerId)!;
    const start = () =>
      room.send(performer, "start", { expectedVersion: version });
    const results = await room.whileLocked(() => [start(), start()]);
    expect(codes(results)).toEqual(["STALE_VERSION", "accepted"]);
    expect((await room.view()).turn!.id).toBe("turn-1");
  });
});
