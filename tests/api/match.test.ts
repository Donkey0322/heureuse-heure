import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  executeCommand,
  startNextMatch,
  replayMatch,
} from "../../src/api/index.ts";
import {
  createTestDatabase,
  expectAccepted,
  expectReplayMatches,
  Room,
} from "./harness.ts";

let test: Awaited<ReturnType<typeof createTestDatabase>>;
beforeAll(async () => {
  test = await createTestDatabase();
});
afterAll(() => test?.drop());

const prepared = async () => (await Room.open(test.database)).prepare();

describe("a whole match", () => {
  it("finishes, reconciles and starts another match in the room", async () => {
    const room = await prepared();
    for (const parts of [["place", "action"], ["place"]]) {
      const { turnId } = await room.startTurn();
      for (const part of parts) {
        expectAccepted(
          await room.send(room.host, "credit", { turnId, sceneRevision: 1, part })
        );
      }
      if (parts.length === 1) {
        expectAccepted(await room.send(room.host, "close", { turnId }));
      }
    }
    const firstTurn = room.envelope("close", { turnId: "turn-1" });
    await room.hostSend("advance");
    expect(await room.view()).toMatchObject({
      phase: "FINISHED",
      scores: [3, 1],
      ranks: [1, 2],
    });
    await expectReplayMatches(room);

    // A duplicate switch, and a request left over from the finished match.
    const next = { finishedMatchId: room.matchId, gameId: "fishbowl" };
    const [a, b] = await Promise.all([
      startNextMatch(test.database, room.host, next),
      startNextMatch(test.database, room.host, next),
    ]);
    expect(a).toEqual(b);
    expect(
      await executeCommand(test.database, room.host, firstTurn)
    ).toMatchObject({ code: "STALE_MATCH" });

    const snapshot = await room.snapshot();
    expect(snapshot).toMatchObject({ matchId: a.matchId, seq: 0 });
    expect(snapshot.participants).toHaveLength(5);
    expect(await room.view()).toMatchObject({ phase: "LOBBY", scores: [] });
    const { stored } = await replayMatch(test.database, room.matchId);
    expect(stored).toMatchObject({ phase: "FINISHED" });
  });
});
