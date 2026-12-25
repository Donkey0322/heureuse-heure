import { createHash, randomInt } from "node:crypto";
import { GameError } from "../../modules/games/error.ts";
import { getGame } from "../../modules/games/index.ts";
import {
  createRoomRequest,
  joinRoomRequest,
  sessionToken,
} from "../../modules/protocol/schemas.ts";
import type { Actor, Role } from "../../types/game.ts";
import { type Client, type Database, transaction } from "../db/database.ts";
import { insertMatch, lockMatch, reconcileMatch } from "./matches.ts";

// Provisional limits, to be confirmed by playtests.
const ROOM_LIFETIME_MS = 12 * 60 * 60 * 1000;
const MAX_PLAYERS = 50;
const PIN_ATTEMPTS = 20;

const hashToken = (token: string) => createHash("sha256").update(token).digest();

function parse<T>(
  schema: { safeParse(input: unknown): { success: boolean; data?: T } },
  input: unknown
): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new GameError("INVALID_COMMAND");
  return result.data as T;
}

export type Session = {
  actor: Actor;
  roomId: string;
  activeMatchId: string;
  /** Epoch milliseconds at which the room closes or closed. */
  closesAt: number;
};

export function requireOpen(session: Session, now: number) {
  if (session.closesAt <= now) throw new GameError("ROOM_EXPIRED");
}

/**
 * Identifies the caller and locks the room row. Commands share the lock.
 * Joining and switching matches take it exclusively, so neither can overlap
 * with a command. The room is always locked before its match.
 */
export async function authenticate(
  client: Client,
  token: string,
  lock: "SHARE" | "UPDATE" = "SHARE"
): Promise<Session> {
  if (!sessionToken.safeParse(token).success) {
    throw new GameError("UNAUTHENTICATED");
  }
  const { rows } = await client.query<{
    id: string;
    role: Role;
    room_id: string;
    active_match_id: string;
    closes_at: number;
  }>(
    `SELECT participant.id, role, room_id, active_match_id,
            (extract(epoch FROM coalesce(ended_at, expires_at)) * 1000)::float8
              AS closes_at
     FROM participant JOIN room ON room.id = room_id
     WHERE token_hash = $1 FOR ${lock} OF room`,
    [hashToken(token)]
  );
  const row = rows[0];
  if (!row) throw new GameError("UNAUTHENTICATED");
  return {
    actor: { id: row.id, role: row.role },
    roomId: row.room_id,
    activeMatchId: row.active_match_id,
    closesAt: row.closes_at,
  };
}

export async function listPlayers(
  client: Client,
  roomId: string
): Promise<string[]> {
  const { rows } = await client.query<{ id: string }>(
    `SELECT id FROM participant
     WHERE room_id = $1 AND role = 'player' ORDER BY position`,
    [roomId]
  );
  return rows.map(({ id }) => id);
}

export type CreatedRoom = {
  roomId: string;
  pin: string;
  matchId: string;
  participantId: string;
};

/** Opens a room. Repeating the call with the same host token returns it. */
export async function createRoom(
  database: Database,
  input: unknown
): Promise<CreatedRoom> {
  const request = parse(createRoomRequest, input);
  const game = getGame(request.gameId);
  const settings = game.parseSettings(request.settings);
  const tokenHash = hashToken(request.hostToken);

  return transaction(database, async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
      tokenHash.toString("hex"),
    ]);
    const existing = await client.query<CreatedRoom & { role: Role }>(
      `SELECT room.id AS "roomId", pin, active_match_id AS "matchId",
              participant.id AS "participantId", role
       FROM participant JOIN room ON room.id = room_id
       WHERE token_hash = $1`,
      [tokenHash]
    );
    if (existing.rows[0]) {
      const { role, ...room } = existing.rows[0];
      if (role !== "host") throw new GameError("FORBIDDEN");
      return room;
    }

    const now = await database.clock(client);
    const { roomId, pin } = await insertRoom(client, now);
    const host = await client.query<{ id: string }>(
      `INSERT INTO participant (room_id, role, token_hash, joined_at)
       VALUES ($1, 'host', $2, to_timestamp($3 / 1000.0)) RETURNING id`,
      [roomId, tokenHash, now]
    );
    const matchId = await insertMatch(client, roomId, game, settings, now);
    return { roomId, pin, matchId, participantId: host.rows[0]!.id };
  });
}

async function insertRoom(client: Client, now: number) {
  for (let attempt = 0; attempt < PIN_ATTEMPTS; attempt++) {
    const pin = String(randomInt(1_000_000)).padStart(6, "0");
    await client.query(
      `UPDATE room SET ended_at = expires_at
       WHERE pin = $1 AND ended_at IS NULL
         AND expires_at <= to_timestamp($2 / 1000.0)`,
      [pin, now]
    );
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO room (pin, created_at, expires_at)
       VALUES ($1, to_timestamp($2 / 1000.0), to_timestamp($3 / 1000.0))
       ON CONFLICT (pin) WHERE ended_at IS NULL DO NOTHING RETURNING id`,
      [pin, now, now + ROOM_LIFETIME_MS]
    );
    if (rows[0]) return { roomId: rows[0].id, pin };
  }
  throw new Error("Could not find a free PIN");
}

export type JoinedRoom = { roomId: string; participantId: string };

/** Joins a room. Repeating the call with the same token returns the guest. */
export async function joinRoom(
  database: Database,
  input: unknown
): Promise<JoinedRoom> {
  const { pin, nickname, token } = parse(joinRoomRequest, input);
  const tokenHash = hashToken(token);

  return transaction(database, async (client) => {
    const room = await client.query<{ id: string; expires: number }>(
      `SELECT id, (extract(epoch FROM expires_at) * 1000)::float8 AS expires
       FROM room WHERE pin = $1 AND ended_at IS NULL FOR UPDATE`,
      [pin]
    );
    const now = await database.clock(client);
    if (!room.rows[0] || room.rows[0].expires <= now) {
      throw new GameError("ROOM_NOT_FOUND");
    }
    const roomId = room.rows[0].id;

    const existing = await client.query<{ id: string; room_id: string }>(
      `SELECT id, room_id FROM participant
       WHERE token_hash = $1 AND role = 'player'`,
      [tokenHash]
    );
    if (existing.rows[0]) {
      if (existing.rows[0].room_id !== roomId) throw new GameError("FORBIDDEN");
      return { roomId, participantId: existing.rows[0].id };
    }

    if ((await listPlayers(client, roomId)).length >= MAX_PLAYERS) {
      throw new GameError("ROOM_FULL", { maxPlayers: MAX_PLAYERS });
    }
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO participant (room_id, role, nickname, token_hash, joined_at)
       VALUES ($1, 'player', $2, $3, to_timestamp($4 / 1000.0))
       ON CONFLICT (token_hash) DO NOTHING RETURNING id`,
      [roomId, nickname, tokenHash, now]
    );
    // The token already belongs to a host or to another room.
    if (!rows[0]) throw new GameError("FORBIDDEN");
    return { roomId, participantId: rows[0].id };
  });
}

/**
 * Starts another match in the same room. `finishedMatchId` names the match
 * being replaced, so a repeated request returns the match it already created.
 */
export async function startNextMatch(
  database: Database,
  token: string,
  request: { finishedMatchId: string; gameId: string; settings?: unknown }
): Promise<{ matchId: string }> {
  const game = getGame(request.gameId);
  const settings = game.parseSettings(request.settings);

  return transaction(database, async (client) => {
    const session = await authenticate(client, token, "UPDATE");
    if (session.actor.role !== "host") throw new GameError("FORBIDDEN");
    const now = await database.clock(client);
    requireOpen(session, now);

    if (session.activeMatchId !== request.finishedMatchId) {
      const { rows } = await client.query(
        `SELECT 1 FROM match WHERE id = $1 AND previous_match_id::text = $2`,
        [session.activeMatchId, request.finishedMatchId]
      );
      if (rows.length === 0) throw new GameError("STALE_MATCH");
      return { matchId: session.activeMatchId };
    }
    const match = (await lockMatch(
      client,
      session.roomId,
      session.activeMatchId
    ))!;
    const status = match.game.status(match.state);
    if (!status.finished) {
      throw new GameError("WRONG_PHASE", { phase: status.phase });
    }
    const matchId = await insertMatch(
      client,
      session.roomId,
      game,
      settings,
      now,
      match.id
    );
    return { matchId };
  });
}

/** Everything one device needs to draw its screen after connecting. */
export async function getSnapshot(database: Database, token: string) {
  return transaction(database, async (client) => {
    const session = await authenticate(client, token);
    const locked = (await lockMatch(
      client,
      session.roomId,
      session.activeMatchId
    ))!;
    const now = await database.clock(client);
    requireOpen(session, now);
    const match = await reconcileMatch(client, locked, now);
    const { rows: participants } = await client.query<{
      id: string;
      role: Role;
      nickname: string | null;
    }>(
      `SELECT id, role, nickname FROM participant
       WHERE room_id = $1 ORDER BY position`,
      [session.roomId]
    );
    return {
      v: 2 as const,
      serverTimeMs: now,
      roomId: session.roomId,
      me: session.actor,
      participants,
      matchId: match.id,
      gameId: match.game.id,
      seq: match.seq,
      view: match.game.view(match.state, session.actor),
    };
  });
}
