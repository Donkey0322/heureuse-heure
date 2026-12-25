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
import type { State } from "../../src/modules/games/fishbowl/state.ts";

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
    const next = { token: room.host, finishedMatchId: room.matchId, gameId: "fishbowl" };
    const [a, b] = await Promise.all([
      startNextMatch(test.database, next),
      startNextMatch(test.database, next),
    ]);
    expect(a).toEqual(b);
    expect(
      await executeCommand(test.database, room.host, firstTurn)
    ).toMatchObject({ code: "STALE_MATCH" });

    const snapshot = await room.snapshot();
    expect(snapshot).toMatchObject({ matchId: a.matchId });
    expect(snapshot.participants).toHaveLength(5);
    expect(await room.view()).toMatchObject({ phase: "LOBBY", scores: [] });
    const { stored } = await replayMatch(test.database, room.matchId);
    expect(stored).toMatchObject({ phase: "FINISHED" });
  });

  it("ties after a pass, partial credit and a correction, and replays", async () => {
    const room = await prepared();
    const credit = (turnId: string, sceneRevision: number, part: string) =>
      room.send(room.host, "credit", { turnId, sceneRevision, part });

    // Team A passes, then guesses both parts early.
    const first = await room.startTurn();
    const { turnId } = first;
    expectAccepted(
      await room.send(first.performer, "pass", { turnId, sceneRevision: 1 })
    );
    expect(await credit(turnId, 1, "place")).toMatchObject({
      code: "STALE_SCENE",
    });
    expectAccepted(await credit(turnId, 2, "place"));
    expectAccepted(await credit(turnId, 2, "action"));
    expect((await room.view()).scores).toEqual([3, 0]);
    // The host misheard one of them, which also costs the bonus.
    await room.hostSend("correct", {
      turnId,
      part: "action",
      credited: false,
      reason: "聽錯了",
    });
    expect((await room.view()).scores).toEqual([1, 0]);

    // Team B guesses one part before the time runs out.
    const second = await room.startTurn();
    expectAccepted(await credit(second.turnId, 1, "place"));
    test.time.now = second.deadlineAt;
    expect(await credit(second.turnId, 1, "action")).toMatchObject({
      code: "TURN_CLOSED",
    });
    await room.refresh();
    await room.hostSend("advance");

    expect(await room.view()).toMatchObject({
      phase: "FINISHED",
      passesLeft: [0, 1],
      scores: [1, 1],
      ranks: [1, 1],
      turns: [
        { points: 1, closeReason: "complete", corrections: [{ part: "action" }] },
        { points: 1, closeReason: "deadline", corrections: [] },
      ],
    });
    await expectReplayMatches(room);
  });
});

describe("preparing a match", () => {
  /** Submits numbered pairs, so that every text names its author. */
  const submit = async (room: Room, person: number, slot: number) =>
    room.send([...room.tokens.values()][person]!, "submit", {
      slot,
      expectedRevision: 0,
      place: `地點${person}-${slot}`,
      action: `動作${person}-${slot}`,
    });
  const lockTeams = (room: Room) => {
    const ids = [...room.tokens.keys()];
    return room.hostSend("lockRoster", {
      teams: [ids.slice(0, 2), ids.slice(2, 4)],
    });
  };
  const storedState = async (room: Room) =>
    (await replayMatch(test.database, room.matchId)).stored as State;

  function expectValidScenes({ scenes }: State, count: number) {
    expect(scenes).toHaveLength(count);
    expect(new Set(scenes.map((scene) => scene.place)).size).toBe(count);
    expect(new Set(scenes.map((scene) => scene.action)).size).toBe(count);
    for (const scene of scenes) {
      expect(scene.placeContributorId).not.toBe(scene.actionContributorId);
    }
  }

  it("needs one pair each for one turn per team and two spares", async () => {
    const room = await Room.open(test.database);
    await lockTeams(room);
    for (const person of [0, 1, 2]) {
      expectAccepted(await submit(room, person, 0));
    }
    expect(
      await room.send(room.host, "lockPool", { expectedVersion: room.version })
    ).toMatchObject({
      code: "INSUFFICIENT_PROMPTS",
      details: { needed: 4, available: 3 },
    });
    expectAccepted(await submit(room, 3, 0));
    await room.hostSend("lockPool");

    expect(await room.view()).toMatchObject({
      phase: "READY",
      totalTurns: 2,
      passesLeft: [1, 1],
    });
    expectValidScenes(await storedState(room), 4);
    await expectReplayMatches(room);
  });

  it("accepts fewer pairs than a higher maximum, and none beyond it", async () => {
    const room = await Room.open(test.database, { maxPairs: 3 });
    await lockTeams(room);
    for (const [person, pairs] of [3, 2, 1, 1].entries()) {
      for (let slot = 0; slot < pairs; slot++) {
        expectAccepted(await submit(room, person, slot));
      }
    }
    expect(await submit(room, 0, 3)).toMatchObject({
      code: "QUOTA_EXCEEDED",
      details: { maxPairs: 3 },
    });
    await room.hostSend("lockPool");
    expectValidScenes(await storedState(room), 6);
  });

  it("shows nobody else's prompts, not even to the host", async () => {
    const room = await Room.open(test.database);
    await lockTeams(room);
    expectAccepted(await submit(room, 0, 0));
    const latecomer = await room.join("戊");
    const [author, ...others] = [...room.tokens.values()];
    expect(JSON.stringify(await room.snapshot(author))).toContain("地點0-0");
    for (const token of [room.host, ...others]) {
      const text = JSON.stringify(await room.snapshot(token));
      expect(text).not.toMatch(/地點|動作/);
    }
    // Someone who joins after the teams are fixed only watches.
    expect(
      await room.send(room.tokens.get(latecomer)!, "submit", {
        slot: 0,
        expectedRevision: 0,
        place: "海邊",
        action: "跳舞",
      })
    ).toMatchObject({ code: "FORBIDDEN" });
  });
});
