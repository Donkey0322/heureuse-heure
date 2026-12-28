import { randomUUID } from "node:crypto";

import type { AnyGame, MatchEvent } from "../../types/game.ts";
import type { Client, Database } from "../db/database.ts";

import { GameError } from "../../modules/games/error.ts";
import { getGame } from "../../modules/games/index.ts";
import { replay } from "../../modules/games/replay.ts";

import { transaction } from "../db/database.ts";

export type Match = {
  id: string;
  roomId: string;
  game: AnyGame;
  state: unknown;
  seq: number;
};

type MatchRow = {
  id: string;
  room_id: string;
  game_id: string;
  rules_version: number;
  state: unknown;
  seq: number;
};

/**
 * A state can only be read by the rules that wrote it. A release that changes
 * the rules therefore closes the rooms that were still using the old ones.
 */
export const followsCurrentRules = (row: {
  game_id: string;
  rules_version: number;
}) => getGame(row.game_id).rulesVersion === row.rules_version;

function toMatch(row: MatchRow): Match {
  if (!followsCurrentRules(row)) throw new GameError("ROOM_EXPIRED");
  return {
    id: row.id,
    roomId: row.room_id,
    game: getGame(row.game_id),
    state: row.state,
    seq: row.seq,
  };
}

const matchColumns = "id, room_id, game_id, rules_version, state, seq";

export async function insertMatch(
  client: Client,
  roomId: string,
  game: AnyGame,
  settings: unknown,
  now: number,
  previousMatchId: string | null = null
): Promise<string> {
  const id = randomUUID();
  const state = game.init(settings);
  const status = game.status(state);
  await client.query(
    `INSERT INTO match (id, room_id, game_id, rules_version, initial_settings,
                        state, phase, version, created_at, previous_match_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, to_timestamp($9 / 1000.0), $10)`,
    [
      id,
      roomId,
      game.id,
      game.rulesVersion,
      JSON.stringify(settings),
      JSON.stringify(state),
      status.phase,
      status.version,
      now,
      previousMatchId,
    ]
  );
  await client.query("UPDATE room SET active_match_id = $2 WHERE id = $1", [
    roomId,
    id,
  ]);
  return id;
}

/** Locks a match until the transaction ends, so that its changes queue up. */
export async function lockMatch(
  client: Client,
  roomId: string,
  matchId: string
): Promise<Match | undefined> {
  // Compared as text so that a malformed ID simply matches nothing.
  const { rows } = await client.query<MatchRow>(
    `SELECT ${matchColumns} FROM match
     WHERE room_id = $1 AND id::text = $2 FOR UPDATE`,
    [roomId, matchId]
  );
  return rows[0] && toMatch(rows[0]);
}

/** Saves a new state with its log entry and its pending notification. */
export async function commitEvent(
  client: Client,
  match: Match,
  state: unknown,
  event: MatchEvent,
  now: number
): Promise<Match> {
  const next = { ...match, state, seq: match.seq + 1 };
  const status = match.game.status(state);
  // One statement, because every round trip prolongs the lock on the match.
  await client.query(
    `WITH logged AS (
       INSERT INTO match_event (match_id, seq, event, created_at)
       VALUES ($1, $5, $9, to_timestamp($8::float8 / 1000.0))
     ), notified AS (
       INSERT INTO outbox (room_id, created_at)
       VALUES ($10, to_timestamp($8::float8 / 1000.0))
     )
     UPDATE match
     SET state = $2, phase = $3, version = $4, seq = $5,
         deadline_at = to_timestamp($6::float8 / 1000.0),
         finished_at = CASE WHEN $7 THEN to_timestamp($8::float8 / 1000.0) END
     WHERE id = $1`,
    [
      match.id,
      JSON.stringify(state),
      status.phase,
      status.version,
      next.seq,
      status.deadline,
      status.finished,
      now,
      JSON.stringify(event),
      match.roomId,
    ]
  );
  return next;
}

/** Applies an overdue deadline to a locked match. */
export async function reconcileMatch(
  client: Client,
  match: Match,
  now: number
): Promise<Match> {
  const state = match.game.reconcile(match.state, now);
  if (state === match.state) return match;
  return commitEvent(client, match, state, { kind: "deadline", now }, now);
}

/**
 * Closes overdue turns and returns how many. Any number of workers may run
 * this at once: each skips matches that another transaction holds, and that
 * transaction reconciles the deadline itself.
 */
export async function closeOverdueMatches(database: Database): Promise<number> {
  for (let closed = 0; ; closed++) {
    const found = await transaction(database, async (client) => {
      const now = await database.clock(client);
      const { rows } = await client.query<MatchRow>(
        `SELECT ${matchColumns} FROM match
         WHERE deadline_at <= to_timestamp($1 / 1000.0)
         ORDER BY deadline_at LIMIT 1 FOR UPDATE SKIP LOCKED`,
        [now]
      );
      if (!rows[0]) return false;
      if (!followsCurrentRules(rows[0])) {
        await client.query(
          "UPDATE match SET deadline_at = NULL WHERE id = $1",
          [rows[0].id]
        );
        return true;
      }
      await reconcileMatch(client, toMatch(rows[0]), now);
      return true;
    });
    if (!found) return closed;
  }
}

/** Rebuilds a match from its log, to check or explain the stored result. */
export async function replayMatch(
  database: Database,
  matchId: string
): Promise<{ stored: unknown; replayed: unknown; events: MatchEvent[] }> {
  return transaction(database, async (client) => {
    const match = await client.query<{
      game_id: string;
      rules_version: number;
      initial_settings: unknown;
      state: unknown;
    }>(
      `SELECT game_id, rules_version, initial_settings, state
       FROM match WHERE id = $1 FOR SHARE`,
      [matchId]
    );
    const row = match.rows[0];
    if (!row) throw new Error(`No match ${matchId}`);
    const game = getGame(row.game_id);
    if (game.rulesVersion !== row.rules_version) {
      throw new Error(
        `Match ${matchId} used rules version ${row.rules_version}, not ${game.rulesVersion}`
      );
    }
    const log = await client.query<{ event: MatchEvent }>(
      "SELECT event FROM match_event WHERE match_id = $1 ORDER BY seq",
      [matchId]
    );
    const events = log.rows.map(({ event }) => event);
    return {
      stored: row.state,
      replayed: replay(game, row.initial_settings, events),
      events,
    };
  });
}
