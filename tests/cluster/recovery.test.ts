import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from "vitest";

import type { Snapshot } from "../api/device.ts";

import { addDisplay, startNextMatch } from "../../src/api/index.ts";
import { Device } from "../api/device.ts";
import {
  codes,
  createTestDatabase,
  expectAccepted,
  expectReplayMatches,
  newToken,
  Room,
} from "../api/harness.ts";

import { startCluster } from "./cluster.ts";

// Every scenario runs against two separate processes, called A and B.
let test: Awaited<ReturnType<typeof createTestDatabase>>;
let cluster: Awaited<ReturnType<typeof startCluster>>;
const devices: Device[] = [];

beforeAll(async () => {
  test = await createTestDatabase({ realClock: true });
  cluster = await startCluster(test.url);
});
beforeEach(async () => {
  cluster.redis.restore();
  await Promise.all(
    cluster.replicas.map(async (replica) => {
      if (!replica.alive) await replica.start();
      await replica.setClockOffset(0);
      await replica.setIdle(false);
      await expect
        .poll(async () => (await replica.health()).sync, { timeout: 5000 })
        .toBe("live");
    })
  );
});
afterEach(() => devices.splice(0).forEach(({ socket }) => socket.disconnect()));
afterAll(async () => {
  await cluster?.close();
  await test?.drop();
});

const connect = (replica: "A" | "B", token: string) => {
  const { port } = cluster.replicas[replica === "A" ? 0 : 1];
  const device = new Device(port, token);
  devices.push(device);
  return device;
};
const prepared = async () => (await Room.open(test.database)).prepare();
const eventsOf = async (room: Room, type: string) =>
  (await expectReplayMatches(room)).filter((event) =>
    event.kind === "command"
      ? (event.command as { type: string }).type === `fishbowl.${type}`
      : event.kind === type
  );
const scored = ({ view }: Snapshot) => view.scores[0] === 1;

/**
 * A turn in progress, seen by its clue giver on replica A and by the host on
 * replica B. `guess` counts the name that the clue giver saw first.
 */
async function playing() {
  const room = await prepared();
  const { performer } = await room.startTurn();
  const giver = connect("A", performer);
  const host = connect("B", room.host);
  await Promise.all(
    [giver, host].map((device) =>
      device.until(({ view }) => view.phase === "ACTIVE")
    )
  );
  const guess = { type: "fishbowl.guess", ...(await room.shown(performer)) };
  return { room, performer, giver, host, guess };
}

it("recovers the original receipt after a replica dies between saving and answering", async () => {
  const [A] = cluster.replicas;
  const { room, performer, giver, host, guess } = await playing();

  await A.dieAt("after-commit");
  const requestId = newToken();
  await expect(giver.command(room, guess, requestId)).rejects.toThrow();
  await A.died();

  // Nobody told B, but the notification was saved with the guess.
  await host.until(scored);

  const again = connect("B", performer);
  await again.until(scored);
  const receipt = expectAccepted(await again.command(room, guess, requestId));
  expect(await again.command(room, guess, requestId)).toEqual(receipt);
  expect(await again.command(room, guess)).toMatchObject({
    code: "STALE_PROMPT",
  });
  const saved = await eventsOf(room, "guess");
  expect(
    saved.map((event) => event.kind === "command" && event.context.now)
  ).toEqual([receipt.acceptedAtMs]);
  expect((await room.view()).scores).toEqual([1, 0]);
});

it("tells the other replica at once, long before it would look itself", async () => {
  const { room, giver, host, guess } = await playing();
  const sentAt = performance.now();
  await giver.command(room, guess);
  await host.until(scored);
  expect(performance.now() - sentAt).toBeLessThan(400);
});

it("repeats a broadcast whose replica died before recording it", async () => {
  const [A, B] = cluster.replicas;
  const { room, giver, host, guess } = await playing();

  // B could announce the guess first, and then A would never get to die.
  await B.setIdle(true);
  await A.dieAt("after-broadcast");
  await giver.command(room, guess).catch(() => undefined);
  await A.died();
  await B.setIdle(false);
  await host.until(scored);
  await expect
    .poll(async () => {
      const { rows } = await test.database.pool.query(
        "SELECT count(*)::int AS n FROM outbox WHERE dispatched_at IS NULL"
      );
      return rows[0].n;
    })
    .toBe(0);
  expect(await eventsOf(room, "guess")).toHaveLength(1);
});

it("settles a skip racing a guess on the other replica", async () => {
  await Promise.all(
    Array.from({ length: 12 }, async (_, index) => {
      const { room, performer, giver, guess } = await playing();
      // The same person, whose phone just moved to the other replica.
      const moved = connect("B", performer);
      await moved.until(() => true);
      const skip = { ...guess, type: "fishbowl.skip" };
      const skipId = newToken();
      const race = [
        () => moved.command(room, skip, skipId),
        () => giver.command(room, guess),
      ];
      if (index % 2) race.reverse();
      const results = await Promise.all(race.map((send) => send()));

      expect(codes(results)).toEqual(["STALE_PROMPT", "accepted"]);
      const skips = await eventsOf(room, "skip");
      expect((await room.view()).scores).toEqual([1 - skips.length, 0]);
      if (skips.length === 0) return;
      // Repeating the skip through the other replica changes nothing more.
      const before = await room.shown(performer);
      expectAccepted(await giver.command(room, skip, skipId));
      expect(await room.shown(performer)).toEqual(before);
      expect(await eventsOf(room, "skip")).toHaveLength(1);
    })
  );
});

it("ends an overdue turn once although both replicas look for it", async () => {
  const { room, giver, host, guess } = await playing();
  await Promise.all(
    cluster.replicas.map((replica) => replica.setClockOffset(47_000))
  );
  await Promise.all(
    [host, giver].map((device) =>
      device.until(({ view }) => view.phase === "WAITING")
    )
  );
  expect(await eventsOf(room, "deadline")).toHaveLength(1);
  // The previous turn's identity cannot act on the next turn.
  await Promise.all(
    cluster.replicas.map((replica) => replica.setClockOffset(0))
  );
  await room.startTurn();
  expect(await giver.command(room, guess)).toMatchObject({
    code: "TURN_CLOSED",
  });
  expect(await eventsOf(room, "deadline")).toHaveLength(1);
});

it("gives a clue giver the same name and time on the other replica", async () => {
  const { room, performer, giver } = await playing();
  giver.socket.disconnect();

  const nickname = giver.latest!.participants.find(
    ({ id }) => id === giver.latest!.me.id
  )!.nickname!;
  const twinId = await room.join(nickname);
  const twin = connect("B", room.tokens.get(twinId)!);
  const after = connect("B", performer);
  await Promise.all([twin, after].map((device) => device.until(() => true)));

  expect(after.latest!.me).toEqual(giver.latest!.me);
  expect(after.latest!.view.turn).toEqual(giver.latest!.view.turn);
  expect(after.latest!.view.secret).toEqual(giver.latest!.view.secret);
  expect(twin.latest!.me.id).toBe(twinId);
  expect(twin.latest!.view.secret).toBeNull();
});

it("replaces an absent clue giver, and ends a turn they abandon", async () => {
  const room = await prepared();
  const [, substituteId] = [...room.tokens.keys()];
  const host = connect("A", room.host);
  const substitute = connect("B", room.tokens.get(substituteId!)!);
  await Promise.all(
    [host, substitute].map((device) => device.until(() => true))
  );

  const guarded = (device: Device, type: string, fields: object = {}) =>
    device.command(room, {
      type: `fishbowl.${type}`,
      expectedVersion: device.latest!.view.version,
      ...fields,
    });
  expectAccepted(
    await guarded(host, "substitute", { performerId: substituteId })
  );
  await substitute.until(({ me, view }) => view.next?.performerId === me.id);
  expectAccepted(await guarded(substitute, "start"));
  await substitute.until(({ view }) => view.secret?.prompt !== undefined);

  // They leave with one name guessed. It counts, and the clock ends the turn.
  await room.guess(room.tokens.get(substituteId!)!);
  substitute.socket.disconnect();
  await Promise.all(
    cluster.replicas.map((replica) => replica.setClockOffset(47_000))
  );
  await host.until(({ view }) => view.phase === "WAITING");
  expect(host.latest!.view).toMatchObject({
    turn: { closeReason: "deadline", points: 1 },
    next: { team: 1 },
  });
});

it("shows a phone that missed the switch only the new match", async () => {
  const { room, performer, giver, guess } = await playing();
  giver.socket.disconnect();
  const seen = giver.latest!.view.secret!.prompt!.text;

  await room.guess(performer, 4);
  for (let round = 1; round < 3; round++) {
    const turn = await room.startTurn();
    await room.guess(turn.performer, 4);
  }
  const { matchId } = await startNextMatch(test.database, {
    token: room.host,
    finishedMatchId: room.matchId,
    gameId: "fishbowl",
  });

  const after = connect("B", performer);
  await after.until((snapshot) => snapshot.matchId === matchId);
  expect(after.latest).toMatchObject({
    me: giver.latest!.me,
    view: { phase: "LOBBY", turn: null, secret: null, ownSubmissions: [] },
  });
  expect(after.received.join()).not.toContain(seen);
  // Its old match accepts nothing more.
  expect(await after.command(room, guess)).toMatchObject({
    code: "STALE_MATCH",
  });
});

it("sends a name to nobody but its writer and the clue giver", async () => {
  // Numbered names, so that no text can appear by coincidence.
  const room = await Room.open(test.database);
  const ids = [...room.tokens.keys()];
  await room.hostSend("lockRoster", { teams: [ids.slice(0, 2), ids.slice(2)] });
  for (const [person, token] of [...room.tokens.values()].entries()) {
    expectAccepted(
      await room.send(token, "submit", {
        slot: 0,
        expectedRevision: 0,
        text: `name-${person}`,
      })
    );
  }
  await room.hostSend("lockPool");
  const displayToken = newToken();
  await addDisplay(test.database, { token: room.host, displayToken });

  const [performer, ...others] = [...room.tokens.values()];
  const giver = connect("B", performer!);
  const audience = [
    connect("A", room.host),
    connect("B", room.host),
    connect("A", displayToken),
    ...others.map((token, index) => connect(index % 2 ? "A" : "B", token)),
  ];
  await room.startTurn();
  const all = (condition: (snapshot: Snapshot) => boolean) =>
    Promise.all([giver, ...audience].map((device) => device.until(condition)));
  await all(({ view }) => view.phase === "ACTIVE");
  await room.send(performer!, "skip", await room.shown(performer!));
  await room.guess(performer!, 2);
  await all(({ view }) => view.scores[0] === 2);

  for (const device of audience) {
    const own = device.latest!.view.ownSubmissions.map(({ text }) => text);
    const sent = device.received.join().match(/name-\d/g) ?? [];
    expect([...new Set(sent)]).toEqual(own);
  }
  // Writers stay anonymous, also to the clue giver.
  expect(giver.received.join()).not.toContain("contributor");
});

it("keeps playing while Redis is unreachable, and recovers", async () => {
  const { room, performer, giver, host, guess } = await playing();
  const syncOf = () =>
    Promise.all(
      cluster.replicas.map(async (replica) => (await replica.health()).sync)
    );

  cluster.redis.cut();
  await expect.poll(syncOf, { timeout: 5000 }).toEqual(["polling", "polling"]);
  expectAccepted(await giver.command(room, guess));
  await host.until(scored);

  cluster.redis.restore();
  await expect.poll(syncOf, { timeout: 5000 }).toEqual(["live", "live"]);
  const next = { type: "fishbowl.guess", ...(await room.shown(performer)) };
  expectAccepted(await giver.command(room, next));
  await host.until(({ view }) => view.scores[0] === 2);
  expect(await eventsOf(room, "guess")).toHaveLength(2);
});

it("counts wrong PINs across both replicas", async () => {
  const address = randomUUID();
  const guess = async (index: number) => {
    const { port } = cluster.replicas[index % 2]!;
    const response = await fetch(`http://127.0.0.1:${port}/api/rooms/join`, {
      method: "POST",
      headers: { "X-Forwarded-For": address },
      body: JSON.stringify({ pin: "000000", nickname: "x", token: newToken() }),
    });
    return response.status;
  };
  const first = await Promise.all(
    Array.from({ length: 60 }, (_, i) => guess(i))
  );
  expect(new Set(first)).toEqual(new Set([404]));
  expect([await guess(0), await guess(1)]).toEqual([429, 429]);
});
