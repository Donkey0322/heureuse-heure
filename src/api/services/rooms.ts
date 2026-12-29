import { createHash, randomInt } from "node:crypto";

import type { Client, Database } from "@/api/db/database.ts";
import type { Actor, Role } from "@/types/game.ts";
import type {
  CreatedRoom,
  JoinedRoom,
  Participant,
  RoomSnapshot,
} from "@/types/room.ts";

import { GameError } from "@/modules/games/error.ts";
import { getGame } from "@/modules/games/index.ts";
import {
  closeRoomRequest,
  createRoomRequest,
  displayRequest,
  findRoomRequest,
  joinRoomRequest,
  nextMatchRequest,
  removePlayerRequest,
  sessionToken,
} from "@/modules/protocol/schemas.ts";

import { transaction } from "@/api/db/database.ts";

import { followsCurrentRules, insertMatch, lockMatch } from "./matches.ts";
import { notifyRoom, revisionOfRoom } from "./outbox.ts";

// Provisional limits, to be confirmed by playtests.
const ROOM_LIFETIME_MS = 12 * 60 * 60 * 1000;
/** How long a room stays stored after its end, with all that guests wrote. */
const ROOM_KEPT_MS = 30 * 24 * 60 * 60 * 1000;
const DELETE_BATCH = 50;
const MAX_PLAYERS = 50;
const MAX_DISPLAYS = 5;
const PIN_ATTEMPTS = 20;

const hashToken = (token: string) =>
  createHash("sha256").update(token).digest();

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

async function lockRoomByPin(
  database: Database,
  client: Client,
  pin: string,
  lock: "SHARE" | "UPDATE"
) {
  const { rows } = await client.query<{ id: string; expires: number }>(
    `SELECT id, (extract(epoch FROM expires_at) * 1000)::float8 AS expires
     FROM room WHERE pin = $1 AND ended_at IS NULL FOR ${lock}`,
    [pin]
  );
  const now = await database.clock(client);
  if (!rows[0] || rows[0].expires <= now) throw new GameError("ROOM_NOT_FOUND");
  return { roomId: rows[0].id, now };
}

async function requireSpace(client: Client, roomId: string) {
  if ((await listPlayers(client, roomId)).length >= MAX_PLAYERS) {
    throw new GameError("ROOM_FULL", { maxPlayers: MAX_PLAYERS });
  }
}

/**
 * Tells whether a new guest could join, before they choose a nickname. It says
 * nothing else about the room, because anyone can try a PIN.
 */
export async function findRoom(database: Database, input: unknown) {
  const { pin } = parse(findRoomRequest, input);
  return transaction(database, async (client) => {
    const { roomId } = await lockRoomByPin(database, client, pin, "SHARE");
    await requireSpace(client, roomId);
    return { pin };
  });
}

/** Joins a room. Repeating the call with the same token returns the guest. */
export async function joinRoom(
  database: Database,
  input: unknown
): Promise<JoinedRoom> {
  const { pin, nickname, token } = parse(joinRoomRequest, input);
  const tokenHash = hashToken(token);

  return transaction(database, async (client) => {
    const { roomId, now } = await lockRoomByPin(
      database,
      client,
      pin,
      "UPDATE"
    );

    const existing = await client.query<{ id: string; room_id: string }>(
      `SELECT id, room_id FROM participant
       WHERE token_hash = $1 AND role = 'player'`,
      [tokenHash]
    );
    if (existing.rows[0]) {
      if (existing.rows[0].room_id !== roomId) throw new GameError("FORBIDDEN");
      return { roomId, participantId: existing.rows[0].id };
    }

    await requireSpace(client, roomId);
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO participant (room_id, role, nickname, token_hash, joined_at)
       VALUES ($1, 'player', $2, $3, to_timestamp($4 / 1000.0))
       ON CONFLICT (token_hash) DO NOTHING RETURNING id`,
      [roomId, nickname, tokenHash, now]
    );
    // The token already belongs to a host or to another room.
    if (!rows[0]) throw new GameError("FORBIDDEN");
    await notifyRoom(client, roomId, now);
    return { roomId, participantId: rows[0].id };
  });
}

/**
 * Lets the host's projector watch the room, without any control over it.
 * Repeating the call with the same display token changes nothing.
 */
export async function addDisplay(
  database: Database,
  input: unknown
): Promise<{ participantId: string }> {
  const { token, displayToken } = parse(displayRequest, input);
  const tokenHash = hashToken(displayToken);

  return transaction(database, async (client) => {
    const session = await authenticate(client, token, "UPDATE");
    if (session.actor.role !== "host") throw new GameError("FORBIDDEN");
    const now = await database.clock(client);
    requireOpen(session, now);

    const displays = await client.query<{ id: string; token_hash: Buffer }>(
      `SELECT id, token_hash FROM participant
       WHERE room_id = $1 AND role = 'display'`,
      [session.roomId]
    );
    const existing = displays.rows.find((row) =>
      row.token_hash.equals(tokenHash)
    );
    if (existing) return { participantId: existing.id };
    if (displays.rows.length >= MAX_DISPLAYS) {
      throw new GameError("ROOM_FULL", { maxDisplays: MAX_DISPLAYS });
    }
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO participant (room_id, role, token_hash, joined_at)
       VALUES ($1, 'display', $2, to_timestamp($3 / 1000.0))
       ON CONFLICT (token_hash) DO NOTHING RETURNING id`,
      [session.roomId, tokenHash, now]
    );
    // The token already belongs to someone else.
    if (!rows[0]) throw new GameError("FORBIDDEN");
    return { participantId: rows[0].id };
  });
}

/**
 * Starts another match in the same room. `finishedMatchId` names the match
 * being replaced, so a repeated request returns the match it already created.
 */
export async function startNextMatch(
  database: Database,
  input: unknown
): Promise<{ matchId: string }> {
  const { token, ...request } = parse(nextMatchRequest, input);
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
    await notifyRoom(client, session.roomId, now);
    return { matchId };
  });
}

/**
 * Takes a guest out of the room, until the match needs its players. The guest
 * can join again as someone new, because without accounts nobody can be told
 * from a stranger. Repeating the call changes nothing.
 */
export async function removePlayer(
  database: Database,
  input: unknown
): Promise<{ participantId: string }> {
  const { token, participantId } = parse(removePlayerRequest, input);
  return transaction(database, async (client) => {
    const session = await authenticate(client, token, "UPDATE");
    if (session.actor.role !== "host") throw new GameError("FORBIDDEN");
    const now = await database.clock(client);
    requireOpen(session, now);

    const { roomId, activeMatchId } = session;
    if (!(await listPlayers(client, roomId)).includes(participantId)) {
      return { participantId };
    }
    const match = (await lockMatch(client, roomId, activeMatchId))!;
    const status = match.game.status(match.state);
    if (!status.gathering) {
      throw new GameError("WRONG_PHASE", { phase: status.phase });
    }
    await client.query("DELETE FROM participant WHERE id = $1", [
      participantId,
    ]);
    await notifyRoom(client, roomId, now);
    return { participantId };
  });
}

/** Ends the room for everyone. Repeating the call changes nothing. */
export async function closeRoom(
  database: Database,
  input: unknown
): Promise<{ roomId: string }> {
  const { token } = parse(closeRoomRequest, input);
  return transaction(database, async (client) => {
    const { actor, roomId, closesAt } = await authenticate(
      client,
      token,
      "UPDATE"
    );
    if (actor.role !== "host") throw new GameError("FORBIDDEN");
    const now = await database.clock(client);
    if (closesAt > now) {
      await client.query(
        "UPDATE room SET ended_at = to_timestamp($2 / 1000.0) WHERE id = $1",
        [roomId, now]
      );
      await notifyRoom(client, roomId, now);
    }
    return { roomId };
  });
}

/**
 * Deletes the rooms that ended long ago, with their guests, matches and logs,
 * and returns how many. Any number of servers may run this at once.
 */
export async function deleteOldRooms(database: Database): Promise<number> {
  for (let deleted = 0; ;) {
    // In batches, so that no transaction holds many locks for long.
    const count = await transaction(database, async (client) => {
      const now = await database.clock(client);
      const { rowCount } = await client.query(
        `DELETE FROM room WHERE id = ANY (ARRAY(
           SELECT id FROM room
           WHERE coalesce(ended_at, expires_at) <= to_timestamp($1 / 1000.0)
           LIMIT ${DELETE_BATCH} FOR UPDATE SKIP LOCKED
         ))`,
        [now - ROOM_KEPT_MS]
      );
      return rowCount ?? 0;
    });
    deleted += count;
    if (count < DELETE_BATCH) return deleted;
  }
}

export type LoadedRoom = {
  open: boolean;
  /** Grows with every change to the room. */
  revision: number;
  /** Whether someone is still in the room. */
  has(actor: Actor): boolean;
  /** Projects an open room for one of its participants. */
  snapshotFor(actor: Actor): RoomSnapshot;
};

/**
 * Reads a room once, to be projected for each of its devices. A turn past its
 * deadline already appears closed, even if no worker has recorded that yet.
 */
export async function loadRoom(
  database: Database,
  roomId: string
): Promise<LoadedRoom> {
  return transaction(database, async (client) => {
    const { rows } = await client.query<{
      pin: string;
      revision: number;
      closes_at: number;
      match_id: string;
      game_id: string;
      rules_version: number;
      state: unknown;
      participants: Participant[];
    }>(
      `SELECT pin, match.id AS match_id, game_id, rules_version, state,
              ${revisionOfRoom} AS revision,
              (extract(epoch FROM coalesce(ended_at, expires_at)) * 1000)::float8
                AS closes_at,
              (SELECT jsonb_agg(jsonb_build_object(
                        'id', id, 'role', role, 'nickname', nickname
                      ) ORDER BY position)
               FROM participant WHERE room_id = room.id) AS participants
       FROM room JOIN match ON match.id = active_match_id
       WHERE room.id = $1`,
      [roomId]
    );
    const row = rows[0];
    if (!row) throw new GameError("ROOM_NOT_FOUND");
    const now = await database.clock(client);
    const game = getGame(row.game_id);
    return {
      open: row.closes_at > now && followsCurrentRules(row),
      revision: row.revision,
      has: ({ id }) => row.participants.some((each) => each.id === id),
      snapshotFor: (actor) => ({
        v: 2,
        serverTimeMs: now,
        roomId,
        pin: row.pin,
        me: actor,
        participants: row.participants,
        matchId: row.match_id,
        gameId: game.id,
        view: game.view(game.reconcile(row.state, now), actor),
      }),
    };
  });
}

/** Identifies a device by its session token. */
export async function getSession(
  database: Database,
  token: string
): Promise<Session> {
  return transaction(database, (client) => authenticate(client, token));
}

export async function getSnapshot(
  database: Database,
  token: string
): Promise<RoomSnapshot> {
  const { roomId, actor } = await getSession(database, token);
  const room = await loadRoom(database, roomId);
  if (!room.open) throw new GameError("ROOM_EXPIRED");
  return room.snapshotFor(actor);
}
