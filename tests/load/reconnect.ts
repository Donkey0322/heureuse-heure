/**
 * Fishbowl reconnect test: 100 rooms of 10 devices with turns in progress on
 * two replicas. One replica is killed while clue givers are counting names.
 *
 * Usage: node tests/load/reconnect.ts [measured runs] [rooms]
 */
import { randomBytes } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { io } from "socket.io-client";

import type { RoomSocket } from "@/app/lib/deliver.ts";
import type { State } from "@/modules/games/fishbowl/state.ts";
import type { View } from "@/modules/games/fishbowl/view.ts";
import type { CreatedRoom, RoomSnapshot } from "@/types/room.ts";

import { createDatabase, replayMatch } from "@/api/index.ts";
import { deliver } from "@/app/lib/deliver.ts";

import { startCluster } from "../cluster/cluster.ts";
import { recreateDatabase } from "../cluster/database.ts";

const RUNS = Number(process.argv[2] ?? 3);
const ROOMS = Number(process.argv[3] ?? 100);
const GUESTS = 8; // With the host and a projector, ten devices per room.
const DEADLINE_MS = 30_000;

const token = () => randomBytes(32).toString("base64url");
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const databaseUrl = await recreateDatabase("heureuse_load");
const database = createDatabase(databaseUrl);
const cluster = await startCluster(databaseUrl);
const origin = `http://127.0.0.1:${cluster.port}`;

async function post<T>(path: string, body: object): Promise<T> {
  const response = await fetch(origin + path, {
    method: "POST",
    // Distinct addresses, since the limits are not what is measured here.
    headers: { "X-Forwarded-For": token() },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${path}: ${await response.text()}`);
  return (await response.json()) as T;
}

class Device {
  readonly socket: RoomSocket;
  latest: RoomSnapshot<View> | undefined;
  /** When the current connection delivered its first snapshot. */
  readyAt = 0;
  drops = 0;

  constructor(sessionToken: string) {
    this.socket = io(origin, {
      transports: ["websocket"],
      auth: { token: sessionToken },
      extraHeaders: { "X-Forwarded-For": token() },
      forceNew: true,
    });
    let fresh = true;
    this.socket.on("connect", () => (fresh = true));
    this.socket.on("disconnect", () => this.drops++);
    this.socket.on("snapshot", (next) => {
      this.latest = next as RoomSnapshot<View>;
      if (fresh) this.readyAt = performance.now();
      fresh = false;
    });
  }

  async until(condition: (view: View) => boolean) {
    const giveUpAt = performance.now() + DEADLINE_MS;
    while (!this.latest || !condition(this.latest.view)) {
      if (performance.now() > giveUpAt) throw new Error("A device stalled");
      await wait(10);
    }
  }
}

const latencies: number[] = [];
class Room {
  readonly room: CreatedRoom;
  readonly host: Device;
  readonly guests: Device[];
  readonly projector: Device;

  constructor(room: CreatedRoom, tokens: string[]) {
    this.room = room;
    const [host, projector, ...guests] = tokens.map((each) => new Device(each));
    this.host = host!;
    this.projector = projector!;
    this.guests = guests;
  }

  get devices() {
    return [this.host, this.projector, ...this.guests];
  }

  async send(device: Device, type: string, fields: object = {}) {
    const { roomId, matchId } = this.room;
    const sentAt = performance.now();
    const result = await deliver(() => device.socket, {
      v: 2,
      requestId: token(),
      roomId,
      matchId,
      command: { type: `fishbowl.${type}`, ...fields },
    });
    latencies.push(performance.now() - sentAt);
    if (result?.status !== "accepted") {
      throw new Error(`${type}: ${JSON.stringify(result)}`);
    }
    return result;
  }

  static async open() {
    const [host, projector, ...guests] = Array.from(
      { length: 2 + GUESTS },
      token
    ) as [string, string, ...string[]];
    const room = await post<CreatedRoom>("/api/rooms", {
      gameId: "fishbowl",
      settings: { maxPrompts: 1, turnSeconds: 180 },
      hostToken: host,
    });
    const ids: string[] = [];
    for (const [index, guest] of guests.entries()) {
      const { participantId } = await post<{ participantId: string }>(
        "/api/rooms/join",
        { pin: room.pin, nickname: `Guest ${index}`, token: guest }
      );
      ids.push(participantId);
    }
    await post("/api/rooms/display", { token: host, displayToken: projector });

    const opened = new Room(room, [host, projector, ...guests]);
    let { version } = { version: 1 };
    const asHost = async (type: string, fields: object = {}) => {
      const result = await opened.send(opened.host, type, {
        expectedVersion: version,
        ...fields,
      });
      ({ version } = result);
    };
    await Promise.all(opened.devices.map((device) => device.until(() => true)));
    await asHost("lockRoster", {
      teams: [0, 1].map((team) => ids.filter((_, i) => i % 2 === team)),
    });
    await Promise.all(
      opened.guests.map((guest, index) =>
        opened.send(guest, "submit", {
          slot: 0,
          expectedRevision: 0,
          text: `name ${index}`,
        })
      )
    );
    await asHost("lockPool");
    await opened.send(opened.guests[0]!, "start", { expectedVersion: version });
    await Promise.all(
      opened.devices.map((device) =>
        device.until(({ phase }) => phase === "ACTIVE")
      )
    );
    return opened;
  }
}

const percentile = (values: number[], p: number) => {
  const sorted = [...values].sort((a, b) => a - b);
  return Math.round(sorted[Math.ceil(p * sorted.length) - 1] ?? NaN);
};
const summary = (values: number[]) =>
  `p50 ${percentile(values, 0.5)}, p95 ${percentile(values, 0.95)}, max ${percentile(values, 1)} ms`;

async function run(label: string, count: number, fault: boolean) {
  const startedAt = performance.now();
  latencies.length = 0;
  const rooms: Room[] = [];
  // A few at a time, as real hosts would never open a hundred at once.
  await Promise.all(
    Array.from({ length: 10 }, async (_, lane) => {
      for (let i = lane; i < count; i += 10) rooms.push(await Room.open());
    })
  );
  const setup = `${rooms.length} rooms in ${Math.round((performance.now() - startedAt) / 1000)} s, commands ${summary(latencies)}`;

  // Clue givers tap at different moments within half a second. The replica dies in
  // the middle, so some taps are finished, some under way, some not sent.
  latencies.length = 0;
  let killedAt = performance.now() + 250;
  const taps = rooms.map(async (room) => {
    await wait(Math.random() * 500);
    const giver = room.guests[0]!;
    return room.send(giver, "guess", {
      turnId: "turn-1",
      promptId: giver.latest!.view.secret!.prompt!.id,
    });
  });
  if (fault) {
    await wait(250);
    killedAt = performance.now();
    await cluster.replicas[0].kill();
  }
  const receipts = await Promise.all(taps);
  const devices = rooms.flatMap((room) => room.devices);
  await Promise.all(
    devices.map((device) => device.until((view) => view.scores[0] === 1))
  );
  const dropped = devices.filter(({ drops }) => drops > 0);
  const recovery = dropped.map(({ readyAt }) => readyAt - killedAt);

  let wrong = 0;
  for (const [index, { room }] of rooms.entries()) {
    const { stored, replayed, events } = await replayMatch(
      database,
      room.matchId
    );
    const guesses = events.filter(
      (event) =>
        event.kind === "command" &&
        (event.command as { type: string }).type === "fishbowl.guess"
    );
    const [saved] = (stored as State).turns[0]!.guesses;
    if (
      guesses.length !== 1 ||
      saved?.at !== receipts[index]!.acceptedAtMs ||
      !isDeepStrictEqual(stored, replayed)
    ) {
      wrong++;
    }
  }
  devices.forEach(({ socket }) => socket.disconnect());

  console.log(`\n${label}`);
  console.log(`  setup     ${setup}`);
  console.log(
    `  guesses   ${receipts.length} sent, ${wrong} lost or duplicated, ${summary(latencies)}`
  );
  if (fault) {
    console.log(
      `  reconnect ${dropped.length} of ${devices.length} devices, ${summary(recovery)}`
    );
    await cluster.replicas[0].start();
  }
  if (wrong > 0) process.exitCode = 1;
}

try {
  await run("Warm-up", Math.min(ROOMS, 10), false);
  await run("Control, no failure", ROOMS, false);
  for (let i = 1; i <= RUNS; i++) await run(`Failure ${i}`, ROOMS, true);
} finally {
  await cluster.close();
  await database.pool.end();
}
