import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  closeOverdueMatches,
  executeCommand,
  replayMatch,
  startNextMatch,
} from "@/api/index.ts";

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

/** Lets the current turn run out of time. */
async function timeOut(room: Room, closesAt: number) {
  test.time.now = closesAt;
  await closeOverdueMatches(test.database);
  await room.refresh();
}

/** Guesses the last names just as the time is up, so that nothing is left. */
async function guessAtTheBell(
  room: Room,
  { performer, closesAt }: { performer: string; closesAt: number },
  count: number
) {
  test.time.now = closesAt - 1;
  await room.guess(performer, count);
}

describe("a whole match", () => {
  it("plays three rounds, reconciles and starts another match", async () => {
    const room = await prepared();
    // Team A empties the bowl once, and team B needs two turns for it.
    for (const guesses of [4, 1, 0, 3]) {
      const turn = await room.startTurn();
      await guessAtTheBell(room, turn, guesses);
      if ((await room.view()).phase === "ACTIVE") {
        await timeOut(room, turn.closesAt);
      }
    }
    const { performer } = await room.startTurn();
    const left = room.envelope("guess", await room.shown(performer));
    await room.guess(performer, 4);
    expect(await room.view()).toMatchObject({
      phase: "FINISHED",
      scores: [8, 4],
      roundScores: [
        [4, 0],
        [0, 4],
        [4, 0],
      ],
      ranks: [1, 2],
    });
    await expectReplayMatches(room);

    // A duplicate switch, and a request left over from the finished match.
    const next = {
      token: room.host,
      finishedMatchId: room.matchId,
      gameId: "fishbowl",
    };
    const [a, b] = await Promise.all([
      startNextMatch(test.database, next),
      startNextMatch(test.database, next),
    ]);
    expect(a).toEqual(b);
    expect(await executeCommand(test.database, performer, left)).toMatchObject({
      code: "STALE_MATCH",
    });

    const snapshot = await room.snapshot();
    expect(snapshot).toMatchObject({ matchId: a.matchId });
    expect(snapshot.participants).toHaveLength(5);
    expect(await room.view()).toMatchObject({ phase: "LOBBY", scores: [] });
    const { stored } = await replayMatch(test.database, room.matchId);
    expect(stored).toMatchObject({ phase: "FINISHED" });
  });

  it("keeps the time that a turn had left when it emptied the bowl", async () => {
    const room = await prepared();
    const { performer, closesAt } = await room.startTurn();
    const { next } = await room.view();
    expect(next).toBeNull();
    // With 20 seconds left on the clock, and one more for taps on their way.
    test.time.now = closesAt - 21_000;
    await room.guess(performer, 4);
    test.time.now += 300_000;
    await closeOverdueMatches(test.database);
    expect(await room.view()).toMatchObject({
      phase: "WAITING",
      round: 1,
      next: { team: 0, secondsLeft: 20 },
    });
    const again = await room.startTurn();
    expect(again.performer).toBe(performer);
    expect(again.closesAt).toBe(test.time.now + 21_000);
    await timeOut(room, again.closesAt);
    expect((await room.view()).next).toMatchObject({
      team: 1,
      secondsLeft: null,
    });
    await expectReplayMatches(room);
  });

  it("lets the host take back a guess, even one that ended the game", async () => {
    const room = await prepared();
    let performer = "";
    for (let round = 0; round < 3; round++) {
      const turn = await room.startTurn();
      ({ performer } = turn);
      await guessAtTheBell(room, turn, 4);
    }
    const { phase, guesses, turn } = await room.view();
    expect(phase).toBe("FINISHED");
    const mistake = {
      turnId: turn!.id,
      promptId: guesses![0]!.id,
      counted: false,
    };
    expect(await room.send(performer, "recount", mistake)).toMatchObject({
      code: "FORBIDDEN",
    });
    expectAccepted(await room.send(room.host, "recount", mistake));
    // Nothing has replaced the match, so it can simply go on.
    expect(await room.view()).toMatchObject({
      phase: "WAITING",
      prompts: { left: 1 },
      scores: [7, 4],
    });
    ({ performer } = await room.startTurn());
    await room.guess(performer);
    expect(await room.view()).toMatchObject({
      phase: "FINISHED",
      scores: [7, 5],
    });
    await expectReplayMatches(room);
  });
});

describe("a release with new rules", () => {
  it("closes rooms that were still playing by the old ones", async () => {
    const [old, current] = await Promise.all([prepared(), prepared()]);
    const { performer, closesAt } = await old.startTurn();
    const shown = await old.shown(performer);
    await current.startTurn();
    await test.database.pool.query(
      `UPDATE match SET rules_version = rules_version - 1, state = '{}'
       WHERE id = $1`,
      [old.matchId]
    );
    await expect(old.snapshot()).rejects.toMatchObject({
      code: "ROOM_EXPIRED",
    });
    expect(await old.send(performer, "guess", shown)).toMatchObject({
      code: "ROOM_EXPIRED",
    });
    // It must not keep the other rooms from being served.
    test.time.now = closesAt;
    await closeOverdueMatches(test.database);
    expect(await closeOverdueMatches(test.database)).toBe(0);
    expect(await current.view()).toMatchObject({ phase: "WAITING" });
  });
});

describe("preparing a match", () => {
  /** Numbered names, so that every text tells its author. */
  const submit = (room: Room, person: number, slot: number) =>
    room.send([...room.tokens.values()][person]!, "submit", {
      slot,
      expectedRevision: 0,
      text: `name ${person}-${slot}`,
    });
  const lockTeams = (room: Room) => {
    const ids = [...room.tokens.keys()];
    return room.hostSend("lockRoster", {
      teams: [ids.slice(0, 2), ids.slice(2, 4)],
    });
  };

  it("needs one name per player, and accepts no more than the maximum", async () => {
    const room = await Room.open(test.database, { maxPrompts: 3 });
    await lockTeams(room);
    for (let slot = 0; slot < 3; slot++) {
      expectAccepted(await submit(room, 0, slot));
    }
    expect(await submit(room, 0, 3)).toMatchObject({
      code: "QUOTA_EXCEEDED",
      details: { maxPrompts: 3 },
    });
    expect(
      await room.send(room.host, "lockPool", { expectedVersion: room.version })
    ).toMatchObject({
      code: "INSUFFICIENT_PROMPTS",
      details: { needed: 4, available: 3 },
    });
    expectAccepted(await submit(room, 1, 0));
    await room.hostSend("lockPool");
    expect(await room.view()).toMatchObject({
      phase: "WAITING",
      prompts: { total: 4, left: 4 },
    });
    await expectReplayMatches(room);
  });

  it("shows nobody else's names, not even to the host", async () => {
    const room = await Room.open(test.database);
    await lockTeams(room);
    expectAccepted(await submit(room, 0, 0));
    const latecomer = await room.join("戊");
    const [author, ...others] = [...room.tokens.values()];
    expect(JSON.stringify(await room.snapshot(author))).toContain("name 0-0");
    for (const token of [room.host, ...others]) {
      expect(JSON.stringify(await room.snapshot(token))).not.toContain(
        "name 0"
      );
    }
    // Someone who joins after the teams are fixed only watches.
    expect(
      await room.send(room.tokens.get(latecomer)!, "submit", {
        slot: 0,
        expectedRevision: 0,
        text: "someone",
      })
    ).toMatchObject({ code: "FORBIDDEN" });
  });
});
