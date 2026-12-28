import { randomBytes, randomUUID } from "node:crypto";
import pg from "pg";
import { expect } from "vitest";

import type { Database } from "../../src/api/index.ts";
import type { fishbowl } from "../../src/modules/games/index.ts";
import type { CommandResult } from "../../src/types/protocol.ts";

import {
  createDatabase,
  createRoom,
  executeCommand,
  getSnapshot,
  joinRoom,
  migrate,
  replayMatch,
} from "../../src/api/index.ts";
import { GRACE_MS } from "../../src/modules/games/fishbowl/limits.ts";
import fixture from "../fixtures/fishbowl-prompts.json" with { type: "json" };

const SERVER_URL =
  process.env.TEST_DATABASE_URL ??
  "postgres://heureuse:heureuse@localhost:54329/heureuse";

/**
 * A database of its own for each test file, with a clock the test can set, or
 * with the real one.
 */
export async function createTestDatabase({ realClock = false } = {}) {
  const name = `test_${randomUUID().replaceAll("-", "")}`;
  const admin = async (sql: string) => {
    const client = new pg.Client({ connectionString: SERVER_URL });
    await client.connect();
    await client.query(sql).finally(() => client.end());
  };
  await admin(`CREATE DATABASE ${name}`);

  const url = new URL(SERVER_URL);
  url.pathname = `/${name}`;
  const time = { now: 1_800_000_000_000 };
  const database = realClock
    ? createDatabase(url.href)
    : createDatabase(url.href, async () => time.now);
  await migrate(database);

  return {
    database,
    url: url.href,
    time,
    async drop() {
      await database.pool.end();
      await admin(`DROP DATABASE ${name} WITH (FORCE)`);
    },
  };
}

export const newToken = () => randomBytes(32).toString("base64url");

/** Drives one room the way its devices would. */
export class Room {
  roomId!: string;
  pin!: string;
  matchId!: string;
  readonly database: Database;
  readonly host = newToken();
  /** Control version after the latest command, as a host screen would know. */
  version = 1;
  /** Session tokens by participant ID. */
  readonly tokens = new Map<string, string>();

  constructor(database: Database) {
    this.database = database;
  }

  static async open(database: Database, settings: object = {}) {
    const room = new Room(database);
    Object.assign(
      room,
      await createRoom(database, {
        gameId: "fishbowl",
        settings,
        hostToken: room.host,
      })
    );
    for (const nickname of ["安", "寶", "彩", "丁"]) await room.join(nickname);
    return room;
  }

  async join(nickname: string) {
    const token = newToken();
    const { participantId } = await joinRoom(this.database, {
      pin: this.pin,
      nickname,
      token,
    });
    this.tokens.set(participantId, token);
    return participantId;
  }

  envelope(
    type: string,
    fields: object = {},
    requestId: string = randomUUID()
  ) {
    return {
      v: 2,
      requestId,
      roomId: this.roomId,
      matchId: this.matchId,
      command: { type: `fishbowl.${type}`, ...fields },
    };
  }

  async send(token: string, type: string, fields?: object, requestId?: string) {
    const result = await executeCommand(
      this.database,
      token,
      this.envelope(type, fields, requestId)
    );
    if (result.status === "accepted") this.version = result.version;
    return result;
  }

  snapshot(token = this.host) {
    return getSnapshot(this.database, token);
  }

  async view(token = this.host) {
    const { view } = await this.snapshot(token);
    return view as ReturnType<typeof fishbowl.view>;
  }

  /** Catches up with a change that no command of ours made. */
  async refresh() {
    this.version = (await this.view()).version;
  }

  async hostSend(type: string, fields: object = {}) {
    return expectAccepted(
      await this.send(this.host, type, {
        expectedVersion: this.version,
        ...fields,
      })
    );
  }

  async prepare() {
    const ids = [...this.tokens.keys()];
    await this.hostSend("lockRoster", {
      teams: [ids.slice(0, 2), ids.slice(2, 4)],
    });
    for (const [index, id] of ids.slice(0, 4).entries()) {
      expectAccepted(
        await this.send(this.tokens.get(id)!, "submit", {
          slot: 0,
          expectedRevision: 0,
          text: fixture.submissions[index]!.text,
        })
      );
    }
    await this.hostSend("lockPool");
    return this;
  }

  /** The next clue giver starts. Returns what is needed to act as them. */
  async startTurn() {
    const { next, version } = await this.view();
    const performer = this.tokens.get(next!.performerId)!;
    expectAccepted(
      await this.send(performer, "start", { expectedVersion: version })
    );
    const { turn } = await this.view();
    return {
      turnId: turn!.id,
      performer,
      /** When the server ends the turn. */
      closesAt: turn!.deadlineAt + GRACE_MS,
    };
  }

  /** Names the prompt that the clue giver sees now, to act on it. */
  async shown(performer: string) {
    const { secret, turn } = await this.view(performer);
    return { turnId: turn!.id, promptId: secret!.prompt!.id };
  }

  /** The clue giver counts this many names, one after the other. */
  async guess(performer: string, count = 1) {
    for (let i = 0; i < count; i++) {
      expectAccepted(
        await this.send(performer, "guess", await this.shown(performer))
      );
    }
  }

  /** Holds the match lock while `work` queues up requests behind it. */
  async whileLocked<T>(work: () => Promise<T>[]): Promise<T[]> {
    const client = await this.database.pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT 1 FROM match WHERE id = $1 FOR UPDATE", [
        this.matchId,
      ]);
      const pending = work();
      await new Promise((resolve) => setTimeout(resolve, 100));
      await client.query("COMMIT");
      return await Promise.all(pending);
    } finally {
      client.release();
    }
  }
}

export function expectAccepted<T extends { status: string }>(result: T) {
  if (result.status !== "accepted") {
    throw new Error(`Expected acceptance, got ${JSON.stringify(result)}`);
  }
  return result as Extract<T, { status: "accepted" }>;
}

/** Outcomes of several requests, in an order that does not depend on timing. */
export const codes = (results: CommandResult[]) =>
  results.map((r) => (r.status === "accepted" ? "accepted" : r.code)).sort();

/** Checks the stored state against its log, and returns the log. */
export async function expectReplayMatches({ database, matchId }: Room) {
  const { stored, replayed, events } = await replayMatch(database, matchId);
  expect(replayed).toEqual(stored);
  return events;
}
