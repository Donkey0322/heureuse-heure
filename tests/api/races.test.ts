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
  it("credits a part once when two host tabs tap together", async () => {
    await Promise.all(
      Array.from({ length: RACES }, async () => {
        const room = await prepared();
        const { turnId } = await room.startTurn();
        const fields = { turnId, sceneRevision: 1, part: "place" };
        const results = await Promise.all([
          room.send(room.host, "credit", fields),
          room.send(room.host, "credit", fields),
        ]);
        expect(codes(results)).toEqual(["ALREADY_CREDITED", "accepted"]);
        expect((await room.view()).scores).toEqual([1, 0]);
        await expectReplayMatches(room);
      })
    );
  });

  it("resolves a pass against a credit in either order", async () => {
    const outcomes = await Promise.all(
      Array.from({ length: RACES }, async (_, index) => {
        const room = await prepared();
        const { turnId, performer } = await room.startTurn();
        const scene = { turnId, sceneRevision: 1 };
        const pass = () => room.send(performer, "pass", scene);
        const credit = () =>
          room.send(room.host, "credit", { ...scene, part: "place" });
        const results = await Promise.all(
          index % 2 ? [pass(), credit()] : [credit(), pass()]
        );
        const view = await room.view();
        const passed = view.passesLeft[0] === 0;
        expect(codes(results)).toEqual(
          passed ? ["STALE_SCENE", "accepted"] : ["PASS_UNAVAILABLE", "accepted"]
        );
        expect(view.scores).toEqual([passed ? 0 : 1, 0]);
        expect(view.turns[0]!.sceneRevision).toBe(passed ? 2 : 1);
        await expectReplayMatches(room);
        return passed;
      })
    );
    expect(new Set(outcomes)).toEqual(new Set([true, false]));
  });

  it("starts one turn when advance is tapped twice", async () => {
    const room = await prepared();
    const { version } = room;
    const advance = () =>
      room.send(room.host, "advance", { expectedVersion: version });
    const results = await room.whileLocked(() => [advance(), advance()]);
    expect(codes(results)).toEqual(["STALE_VERSION", "accepted"]);
    expect((await room.view()).turns).toHaveLength(1);
  });
});
