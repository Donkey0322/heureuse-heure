import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from "vitest";
import { addDisplay, startNextMatch } from "../../src/api/index.ts";
import { Device, type Snapshot } from "../api/device.ts";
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
const turnOf = ({ view }: Snapshot) => view.turns.at(-1)!;
const eventsOf = async (room: Room, type: string) =>
  (await expectReplayMatches(room)).filter((event) =>
    event.kind === "command"
      ? (event.command as { type: string }).type === `fishbowl.${type}`
      : event.kind === type
  );
const credit = (turnId: string, part = "place", sceneRevision = 1) => ({
  type: "fishbowl.credit",
  turnId,
  sceneRevision,
  part,
});

it("recovers the original receipt after a replica dies between saving and answering", async () => {
  const [A] = cluster.replicas;
  const room = await prepared();
  const { turnId } = await room.startTurn();
  const host = connect("A", room.host);
  const guest = connect("B", [...room.tokens.values()][1]!);
  await Promise.all(
    [host, guest].map((device) =>
      device.until(({ view }) => view.phase === "ACTIVE")
    )
  );

  await A.dieAt("after-commit");
  const requestId = newToken();
  await expect(
    host.command(room, credit(turnId), requestId)
  ).rejects.toThrow();
  await A.died();

  // Nobody told B, but the notification was saved with the credit.
  await guest.until((snapshot) => turnOf(snapshot).credited.place);

  const again = connect("B", room.host);
  await again.until((snapshot) => turnOf(snapshot).credited.place);
  const receipt = expectAccepted(
    await again.command(room, credit(turnId), requestId)
  );
  expect(await again.command(room, credit(turnId), requestId)).toEqual(receipt);
  expect(await again.command(room, credit(turnId))).toMatchObject({
    code: "ALREADY_CREDITED",
  });
  const saved = await eventsOf(room, "credit");
  expect(saved.map((event) => event.kind === "command" && event.context.now))
    .toEqual([receipt.acceptedAtMs]);
  expect((await room.view()).scores).toEqual([1, 0]);
});

it("tells the other replica at once, long before it would look itself", async () => {
  const room = await prepared();
  const { turnId } = await room.startTurn();
  const host = connect("A", room.host);
  const guest = connect("B", [...room.tokens.values()][1]!);
  await Promise.all([host, guest].map((device) => device.until(() => true)));
  const sentAt = performance.now();
  await host.command(room, credit(turnId));
  await guest.until((snapshot) => turnOf(snapshot).credited.place);
  expect(performance.now() - sentAt).toBeLessThan(400);
});

it("repeats a broadcast whose replica died before recording it", async () => {
  const [A] = cluster.replicas;
  const room = await prepared();
  const { turnId } = await room.startTurn();
  const host = connect("A", room.host);
  const guest = connect("B", [...room.tokens.values()][1]!);
  await Promise.all([host, guest].map((device) => device.until(() => true)));

  await A.dieAt("after-broadcast");
  await host.command(room, credit(turnId)).catch(() => undefined);
  await A.died();
  await guest.until((snapshot) => turnOf(snapshot).credited.place);
  await expect
    .poll(async () => {
      const { rows } = await test.database.pool.query(
        "SELECT count(*)::int AS n FROM outbox WHERE dispatched_at IS NULL"
      );
      return rows[0].n;
    })
    .toBe(0);
  expect(await eventsOf(room, "credit")).toHaveLength(1);
});

it("settles a pass racing a credit on the other replica", async () => {
  const rooms = await Promise.all(Array.from({ length: 12 }, prepared));
  await Promise.all(
    rooms.map(async (room, index) => {
      const { turnId, performer } = await room.startTurn();
      const host = connect("A", room.host);
      const giver = connect("B", performer);
      await Promise.all([host, giver].map((device) => device.until(() => true)));
      const pass = { type: "fishbowl.pass", turnId, sceneRevision: 1 };
      const passId = newToken();
      const race = [
        () => giver.command(room, pass, passId),
        () => host.command(room, credit(turnId)),
      ];
      if (index % 2) race.reverse();
      const results = await Promise.all(race.map((send) => send()));

      const view = await room.view();
      const passed = view.passesLeft[0] === 0;
      expect(codes(results)).toEqual(
        passed ? ["STALE_SCENE", "accepted"] : ["PASS_UNAVAILABLE", "accepted"]
      );
      expect(view.scores).toEqual([passed ? 0 : 1, 0]);
      if (!passed) return;
      // Repeating the pass through the other replica spends nothing more.
      const elsewhere = connect("A", performer);
      expectAccepted(await elsewhere.command(room, pass, passId));
      expect(turnOf(await room.snapshot() as Snapshot).sceneRevision).toBe(2);
      expect(await eventsOf(room, "pass")).toHaveLength(1);
    })
  );
});

it("ends an overdue turn once although both replicas look for it", async () => {
  const room = await prepared();
  const { turnId } = await room.startTurn();
  const host = connect("A", room.host);
  const guest = connect("B", [...room.tokens.values()][1]!);
  await Promise.all([host, guest].map((device) => device.until(() => true)));

  await Promise.all(
    cluster.replicas.map((replica) => replica.setClockOffset(46_000))
  );
  await Promise.all(
    [host, guest].map((device) =>
      device.until(({ view }) => view.phase === "REVIEW")
    )
  );
  expect(await eventsOf(room, "deadline")).toHaveLength(1);
  // The previous turn's identity cannot act on the next turn.
  await Promise.all(
    cluster.replicas.map((replica) => replica.setClockOffset(0))
  );
  await room.refresh();
  await room.startTurn();
  expect(await host.command(room, { type: "fishbowl.close", turnId }))
    .toMatchObject({ code: "TURN_CLOSED" });
  expect(await eventsOf(room, "deadline")).toHaveLength(1);
});

it("gives a clue giver the same scene and time on the other replica", async () => {
  const room = await prepared();
  const { performer } = await room.startTurn();
  const before = connect("A", performer);
  await before.until(({ view }) => view.phase === "ACTIVE");
  before.socket.disconnect();

  const nickname = before.latest!.participants.find(
    ({ id }) => id === before.latest!.me.id
  )!.nickname!;
  const twinId = await room.join(nickname);
  const twin = connect("B", room.tokens.get(twinId)!);
  const after = connect("B", performer);
  await Promise.all([twin, after].map((device) => device.until(() => true)));

  expect(after.latest!.me).toEqual(before.latest!.me);
  expect(turnOf(after.latest!)).toEqual(turnOf(before.latest!));
  expect(twin.latest!.me.id).toBe(twinId);
  expect(turnOf(twin.latest!).scene).toEqual({});
});

it("replaces an absent clue giver, and ends a turn they abandon", async () => {
  const room = await prepared();
  await room.hostSend("advance");
  const [, substituteId] = [...room.tokens.keys()];
  const host = connect("A", room.host);
  const substitute = connect("B", room.tokens.get(substituteId!)!);
  await Promise.all([host, substitute].map((device) => device.until(() => true)));

  const guarded = (type: string, fields: object = {}) =>
    host.command(room, {
      type: `fishbowl.${type}`,
      expectedVersion: host.latest!.view.version,
      ...fields,
    });
  expectAccepted(await guarded("substitute", { performerId: substituteId }));
  await substitute.until((s) => turnOf(s).performerId === s.me.id);
  const { id: turnId } = turnOf(substitute.latest!);
  expectAccepted(
    await substitute.command(room, { type: "fishbowl.ready", turnId })
  );
  await host.until((snapshot) => turnOf(snapshot).ready);
  expectAccepted(await guarded("start"));
  await substitute.until((s) => turnOf(s).scene.place !== undefined);

  // They leave with one part guessed. The host keeps it and moves on.
  expectAccepted(await host.command(room, credit(turnId)));
  substitute.socket.disconnect();
  expectAccepted(await host.command(room, { type: "fishbowl.close", turnId }));
  await host.until(({ view }) => view.phase === "REVIEW");
  expect(turnOf(host.latest!)).toMatchObject({ closeReason: "host", points: 1 });
});

it("shows a phone that missed the switch only the new match", async () => {
  const room = await prepared();
  const { performer, turnId } = await room.startTurn();
  const before = connect("A", performer);
  await before.until((snapshot) => turnOf(snapshot).scene.place !== undefined);
  before.socket.disconnect();

  expectAccepted(await room.send(room.host, "close", { turnId }));
  const second = await room.startTurn();
  expectAccepted(await room.send(room.host, "close", { turnId: second.turnId }));
  await room.hostSend("advance");
  const { matchId } = await startNextMatch(test.database, {
    token: room.host,
    finishedMatchId: room.matchId,
    gameId: "fishbowl",
  });

  const after = connect("B", performer);
  await after.until((snapshot) => snapshot.matchId === matchId);
  expect(after.latest).toMatchObject({
    me: before.latest!.me,
    view: { phase: "LOBBY", turns: [], ownSubmissions: [] },
  });
  const secrets = Object.values(turnOf(before.latest!).scene);
  expect(secrets).toHaveLength(2);
  for (const secret of secrets) expect(after.received.join()).not.toContain(secret);
  // Its old match accepts nothing more.
  expect(
    await after.command(room, { type: "fishbowl.pass", turnId, sceneRevision: 1 })
  ).toMatchObject({ code: "STALE_MATCH" });
});

it("sends a hidden scene to nobody but the host and the clue giver", async () => {
  // Numbered prompts, so that no text can appear by coincidence.
  const room = await Room.open(test.database);
  const ids = [...room.tokens.keys()];
  await room.hostSend("lockRoster", { teams: [ids.slice(0, 2), ids.slice(2)] });
  for (const [person, token] of [...room.tokens.values()].entries()) {
    expectAccepted(
      await room.send(token, "submit", {
        slot: 0,
        expectedRevision: 0,
        place: `place-${person}`,
        action: `action-${person}`,
      })
    );
  }
  await room.hostSend("lockPool");
  const displayToken = newToken();
  await addDisplay(test.database, { token: room.host, displayToken });

  const [performer, teammate, ...opponents] = [...room.tokens.values()];
  const host = connect("A", room.host);
  const giver = connect("B", performer!);
  const audience = [
    connect("A", displayToken),
    connect("B", displayToken),
    connect("A", teammate!),
    ...opponents.map((token) => connect("B", token)),
  ];
  const everyone = [host, giver, ...audience];
  const { turnId } = await room.startTurn();
  const all = (condition: (snapshot: Snapshot) => boolean) =>
    Promise.all(everyone.map((device) => device.until(condition)));
  await all(({ view }) => view.phase === "ACTIVE");
  const first = turnOf(giver.latest!).scene;
  expect(turnOf(host.latest!).scene).toEqual(first);

  expectAccepted(
    await giver.command(room, { type: "fishbowl.pass", turnId, sceneRevision: 1 })
  );
  await all((snapshot) => turnOf(snapshot).sceneRevision === 2);
  const second = turnOf(giver.latest!).scene;
  expect(second).not.toEqual(first);

  expectAccepted(await host.command(room, credit(turnId, "place", 2)));
  await all((snapshot) => turnOf(snapshot).credited.place);

  for (const device of audience) {
    // A person may of course read back what they wrote themselves.
    const own = device.latest!.view.ownSubmissions.flatMap(
      ({ place, action }) => [place, action]
    );
    const sent = new Set(device.received.join().match(/(place|action)-\d/g));
    for (const text of own) sent.delete(text);
    const released = own.includes(second.place!) ? [] : [second.place];
    expect([...sent]).toEqual(released);
  }
  // Contributors stay anonymous, and prompts nobody has played stay hidden.
  expect(host.received.join()).not.toMatch(/ontributorId/);
  expect(new Set(host.received.join().match(/place-\d/g)).size).toBe(2);
});

it("keeps playing while Redis is unreachable, and recovers", async () => {
  const room = await prepared();
  const { turnId } = await room.startTurn();
  const host = connect("A", room.host);
  const guest = connect("B", [...room.tokens.values()][1]!);
  await Promise.all([host, guest].map((device) => device.until(() => true)));
  const syncOf = () =>
    Promise.all(
      cluster.replicas.map(async (replica) => (await replica.health()).sync)
    );

  cluster.redis.cut();
  await expect.poll(syncOf, { timeout: 5000 }).toEqual(["polling", "polling"]);
  expectAccepted(await host.command(room, credit(turnId, "place")));
  await guest.until((snapshot) => turnOf(snapshot).credited.place);

  cluster.redis.restore();
  await expect.poll(syncOf, { timeout: 5000 }).toEqual(["live", "live"]);
  expectAccepted(await host.command(room, credit(turnId, "action")));
  await guest.until(({ view }) => view.phase === "REVIEW");
  expect(await eventsOf(room, "credit")).toHaveLength(2);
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
  const first = await Promise.all(Array.from({ length: 60 }, (_, i) => guess(i)));
  expect(new Set(first)).toEqual(new Set([404]));
  expect([await guess(0), await guess(1)]).toEqual([429, 429]);
});
