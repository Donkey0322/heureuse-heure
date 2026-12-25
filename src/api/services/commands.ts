import { createHash, randomUUID } from "node:crypto";
import { GameError } from "../../modules/games/error.ts";
import { commandEnvelope } from "../../modules/protocol/schemas.ts";
import type { Accepted, CommandResult } from "../../types/protocol.ts";
import { type Database, transaction } from "../db/database.ts";
import { commitEvent, lockMatch, reconcileMatch } from "./matches.ts";
import { authenticate, listPlayers, requireOpen } from "./rooms.ts";

/**
 * Runs one game command. The state change, its log entry, the receipt and the
 * pending notification commit together, and only then does the caller get an
 * answer. Repeating a committed request returns its original receipt.
 *
 * Rejections are not stored: they changed nothing, and the same request may
 * become valid later.
 */
export async function executeCommand(
  database: Database,
  token: string,
  input: unknown
): Promise<CommandResult> {
  const envelope = commandEnvelope.safeParse(input);
  if (!envelope.success) {
    const requestId = (input as { requestId?: unknown } | null)?.requestId;
    return {
      v: 2,
      status: "rejected",
      requestId: typeof requestId === "string" ? requestId : "",
      code: "INVALID_COMMAND",
    };
  }
  const { requestId, roomId, matchId, command } = envelope.data;

  const reject = (error: unknown): CommandResult => {
    if (!(error instanceof GameError)) throw error;
    return {
      v: 2,
      status: "rejected",
      requestId,
      code: error.code,
      ...(error.details && { details: error.details }),
    };
  };

  try {
    return await transaction(database, async (client) => {
      const session = await authenticate(client, token);
      const { actor } = session;
      if (session.roomId !== roomId) throw new GameError("FORBIDDEN");
      const locked = await lockMatch(client, roomId, matchId);
      if (!locked) throw new GameError("STALE_MATCH");

      const parsed = locked.game.parseCommand(command);
      const fingerprint = createHash("sha256")
        .update(JSON.stringify(parsed))
        .digest();
      const receipt = await client.query<{
        fingerprint: Buffer;
        outcome: Accepted;
      }>(
        `SELECT fingerprint, outcome FROM command_receipt
         WHERE actor_id = $1 AND match_id = $2 AND request_id = $3`,
        [actor.id, locked.id, requestId]
      );
      if (receipt.rows[0]) {
        if (!receipt.rows[0].fingerprint.equals(fingerprint)) {
          throw new GameError("REQUEST_CONFLICT");
        }
        return receipt.rows[0].outcome;
      }

      if (session.activeMatchId !== locked.id) {
        throw new GameError("STALE_MATCH");
      }

      // Sampled after taking the lock, so waiting in line counts as elapsed.
      const now = await database.clock(client);
      requireOpen(session, now);
      const match = await reconcileMatch(client, locked, now);
      const context = {
        now,
        seed: randomUUID(),
        players: await listPlayers(client, roomId),
      };
      let state: unknown;
      try {
        state = match.game.apply(match.state, actor, parsed, context);
      } catch (error) {
        // Return instead of throwing, to keep a deadline applied just above.
        return reject(error);
      }
      const next = await commitEvent(
        client,
        match,
        state,
        { kind: "command", actor, command: parsed, context },
        now
      );
      const outcome: Accepted = {
        v: 2,
        status: "accepted",
        requestId,
        receiptId: randomUUID(),
        matchId: match.id,
        seq: next.seq,
        version: match.game.status(state).version,
        acceptedAtMs: now,
      };
      await client.query(
        `INSERT INTO command_receipt
           (actor_id, match_id, request_id, fingerprint, outcome)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          actor.id,
          match.id,
          requestId,
          fingerprint,
          JSON.stringify(outcome),
        ]
      );
      return outcome;
    });
  } catch (error) {
    return reject(error);
  }
}
