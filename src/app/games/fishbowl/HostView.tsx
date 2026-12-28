import { useState } from "react";
import styled from "styled-components";

import type { Snapshot } from "./participants.ts";
import type { Send } from "@/app/lib/useAction.ts";
import type { ReactNode } from "react";

import { Columns, Friends, Title } from "@/app/components/ui.tsx";
import { text } from "@/app/text.ts";

import { HostPlay } from "./HostPlay.tsx";
import { CollectingCard, LobbyCard, SettingsCard } from "./HostSetup.tsx";

const Setup = styled(Columns)<{ $lobby: boolean }>`
  margin-top: 0.75rem;
  @media (min-width: 60em) {
    grid-template-columns: ${({ $lobby }) => ($lobby ? "1fr 2fr" : "1fr")};
    font-size: 0.93rem;
    > section {
      padding: 0.85rem;
    }
  }
`;

const Toolbar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
  p {
    flex: 1 1 18rem;
    font-size: 0.92rem;
  }
  summary {
    border: var(--edge);
    border-radius: 1rem;
    padding: 0.35rem 0.85rem;
    background: var(--lilac);
    box-shadow: var(--lift);
  }
  details[open] {
    flex-basis: 100%;
  }
  details[open] summary {
    width: fit-content;
    margin-left: auto;
  }
  section {
    margin-top: 0.6rem;
  }
  @media (min-width: 60em) {
    form {
      display: flex;
      align-items: center;
      gap: 2rem;
    }
    label {
      flex: 1;
      margin: 0;
    }
  }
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
      <Invite>
        <Title>{lobby ? text.lobby.title : text.collecting.title}</Title>
      </Invite>
      <Toolbar>
        <p>{lobby ? text.host.projectable : text.join.room(snapshot.pin)}</p>
        <details>
          <summary>{text.settings.title}</summary>
          <SettingsCard
            view={view}
            send={send}
            onEdited={(edited) => setEditedFrom(edited ? stored : null)}
          />
        </details>
      </Toolbar>
      <Setup $lobby={lobby}>
        {lobby && joinCard}
        {lobby ? (
          <LobbyCard key={matchId} {...step} />
        ) : (
          <CollectingCard {...step} />
        )}
      </Setup>
    </>
  );
}
