import type { Actor, Role } from "./game.ts";

export type Participant = { id: string; role: Role; nickname: string | null };

/** Everything one device needs to draw its screen. */
export type RoomSnapshot<View = unknown> = {
  v: 2;
  serverTimeMs: number;
  roomId: string;
  pin: string;
  me: Actor;
  participants: Participant[];
  matchId: string;
  gameId: string;
  view: View;
};

export type CreatedRoom = {
  roomId: string;
  pin: string;
  matchId: string;
  participantId: string;
};

export type JoinedRoom = { roomId: string; participantId: string };
