import type { Settings } from "./commands.ts";
import type { Part } from "./limits.ts";

export type Phase =
  | "LOBBY"
  | "COLLECTING"
  | "READY"
  | "TURN_READY"
  | "ACTIVE"
  | "REVIEW"
  | "FINISHED";

export type Submission = {
  contributorId: string;
  slot: number;
  revision: number;
  place: string;
  action: string;
};

export type Scene = {
  id: string;
  place: string;
  placeContributorId: string;
  action: string;
  actionContributorId: string;
};

export type Credit = {
  /** When the host accepted it during play. Null if granted during review. */
  acceptedAt: number | null;
  revoked: boolean;
};

export type Correction = {
  part: Part;
  credited: boolean;
  reason: string;
  at: number;
};

export type Turn = {
  id: string;
  team: number;
  performerId: string;
  sceneId: string;
  sceneRevision: number;
  retiredSceneIds: string[];
  ready: boolean;
  openedAt: number | null;
  deadlineAt: number | null;
  closedAt: number | null;
  closeReason: "complete" | "deadline" | "host" | null;
  credits: Record<Part, Credit | null>;
  corrections: Correction[];
};

export type State = {
  phase: Phase;
  version: number;
  settings: Settings;
  teams: string[][];
  submissions: Submission[];
  scenes: Scene[];
  /** Planned turns, fixed when the pool locks. */
  schedule: { team: number; performerId: string; sceneId: string }[];
  /** One reserved scene per team. Null once used. */
  spares: (string | null)[];
  /** Turns created so far. The last one is current. */
  turns: Turn[];
};
