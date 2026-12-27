import { type ReactNode, useState } from "react";
import { Columns, Title } from "../../components/ui.tsx";
import type { Send } from "../../lib/useAction.ts";
import { text } from "../../text.ts";
import { HostPlay } from "./HostPlay.tsx";
import { CollectingCard, LobbyCard, SettingsCard } from "./HostSetup.tsx";
import type { Snapshot } from "./participants.ts";

type Props = {
  snapshot: Snapshot;
  send: Send;
  serverNow: () => number;
  /** Starts another match with the same settings. */
  playAgain: () => Promise<unknown>;
  /** How to join, shown until the teams are fixed. */
  joinCard: ReactNode;
};

export function HostView({
  snapshot,
  send,
  serverNow,
  playAgain,
  joinCard,
}: Props) {
  const { matchId, view } = snapshot;
  // Remembers which stored settings were edited, so that saving, or a change
  // made on another screen, clears the flag together with the form.
  const stored = JSON.stringify(view.settings);
  const [editedFrom, setEditedFrom] = useState<string | null>(null);
  const step = { snapshot, send, unsaved: editedFrom === stored };
  const lobby = view.phase === "LOBBY";

  if (!lobby && view.phase !== "COLLECTING") {
    return (
      <HostPlay
        snapshot={snapshot}
        send={send}
        serverNow={serverNow}
        playAgain={playAgain}
      />
    );
  }
  return (
    <>
      <Title>{lobby ? text.lobby.title : text.collecting.title}</Title>
      <p>{lobby ? text.host.projectable : text.join.room(snapshot.pin)}</p>
      <Columns>
        {lobby && joinCard}
        {lobby ? (
          <LobbyCard key={matchId} {...step} />
        ) : (
          <CollectingCard {...step} />
        )}
        <SettingsCard
          view={view}
          send={send}
          onEdited={(edited) => setEditedFrom(edited ? stored : null)}
        />
      </Columns>
    </>
  );
}
