import { useState } from "react";
import styled from "styled-components";

import type { Snapshot } from "./participants.ts";
import type { Send } from "@/app/lib/useAction.ts";
import type { ReactNode } from "react";

import { Friends, Title } from "@/app/components/ui.tsx";
import { text } from "@/app/text.ts";

import { HostLobby } from "./HostLobby.tsx";
import { HostPlay } from "./HostPlay.tsx";
import { CollectingCard, SettingsPopup } from "./HostSetup.tsx";

const Toolbar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
`;

const Invite = styled(Friends)`
  width: fit-content;
  margin: auto;
  --friend-size: min(12vw, 7rem);
  &::before {
    right: 97%;
  }
  &::after {
    left: 97%;
  }
  @media (max-width: 52em) {
    &::before,
    &::after {
      display: none;
    }
  }
`;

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
  const unsaved = editedFrom === stored;
  const settings = (
    <SettingsPopup
      view={view}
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
      />
    );
  }
  if (view.phase === "COLLECTING") {
    return (
      <>
        <Invite>
          <Title>{text.collecting.title}</Title>
        </Invite>
        <Toolbar>
          <p>{text.join.room(snapshot.pin)}</p>
          {settings}
        </Toolbar>
        <CollectingCard snapshot={snapshot} send={send} unsaved={unsaved} />
      </>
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
