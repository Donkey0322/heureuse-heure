import { useState } from "react";

import type { Snapshot } from "./participants.ts";
import type { Send } from "@/app/lib/useAction.ts";
import type { ReactNode } from "react";

import { HostCollecting } from "./HostCollecting.tsx";
import { HostLobby } from "./HostLobby.tsx";
import { HostPlay } from "./HostPlay.tsx";
import { guestsOf } from "./participants.ts";
import { SettingsPopup } from "./SettingsPopup.tsx";

type Props = {
  snapshot: Snapshot;
  send: Send;
  serverNow: () => number;
  /** Starts another match with the same settings. */
  playAgain: () => Promise<unknown>;
  /** How to join, shown until the teams are fixed. */
  joinCard: ReactNode;
  /** Works until the teams are fixed. */
  removePlayer: (participantId: string) => Promise<unknown>;
};

export function HostView({
  snapshot,
  send,
  serverNow,
  playAgain,
  joinCard,
  removePlayer,
}: Props) {
  const { matchId, view } = snapshot;
  // Remembers which stored settings were edited, so that saving, or a change
  // made on another screen, clears the flag together with the form.
  const stored = JSON.stringify(view.settings);
  const [editedFrom, setEditedFrom] = useState<string | null>(null);
  const unsaved = editedFrom === stored;
  const settings = (
    <SettingsPopup
      view={view}
      players={
        view.phase === "LOBBY"
          ? guestsOf(snapshot).length
          : view.teams.flat().length
      }
      send={send}
      onEdited={(edited) => setEditedFrom(edited ? stored : null)}
    />
  );

  if (view.phase === "LOBBY") {
    return (
      <HostLobby
        key={matchId}
        snapshot={snapshot}
        send={send}
        unsaved={unsaved}
        settings={settings}
        joinCard={joinCard}
        removePlayer={removePlayer}
      />
    );
  }
  if (view.phase === "COLLECTING") {
    return (
      <HostCollecting
        key={matchId}
        snapshot={snapshot}
        send={send}
        unsaved={unsaved}
        settings={settings}
      />
    );
  }
  return (
    <HostPlay
      snapshot={snapshot}
      send={send}
      serverNow={serverNow}
      playAgain={playAgain}
    />
  );
}
