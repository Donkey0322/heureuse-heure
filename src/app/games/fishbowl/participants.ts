import type { View } from "@/modules/games/fishbowl/view.ts";
import type { RoomSnapshot } from "@/types/room.ts";

export type Snapshot = RoomSnapshot<View>;

export const guestsOf = ({ participants }: Snapshot) =>
  participants.filter(({ role }) => role === "player");

export const nicknameOf = ({ participants }: Snapshot, id: string) =>
  participants.find((participant) => participant.id === id)?.nickname ?? "";

/** The teams in first place. More than one means a tie. */
export const winnersOf = ({ view }: Snapshot) =>
  (view.ranks ?? []).flatMap((rank, team) => (rank === 1 ? [team] : []));
