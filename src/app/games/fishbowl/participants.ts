import type { View } from "@/modules/games/fishbowl/view.ts";
import type { RoomSnapshot } from "@/types/room.ts";

export type Snapshot = RoomSnapshot<View>;

export const guestsOf = ({ participants }: Snapshot) =>
  participants.filter(({ role }) => role === "player");

export const nicknameOf = ({ participants }: Snapshot, id: string) =>
  participants.find((participant) => participant.id === id)?.nickname ?? "";

/** Roughly how many times its font size a name is wide. */
export const widthOf = (name: string) =>
  Array.from(name).reduce(
    (sum, letter) =>
      sum +
      (/[ -~À-ɏ]/.test(letter) ? (/[A-Zmw@%]/.test(letter) ? 0.85 : 0.6) : 1.1),
    0
  );
