import { useEffect, useState } from "react";
import styled, { keyframes } from "styled-components";

import type { Snapshot } from "./participants.ts";
import type { Send } from "@/app/lib/useAction.ts";
import type { View } from "@/modules/games/fishbowl/view.ts";

import { promptsNeeded } from "@/modules/games/fishbowl/limits.ts";

import { Popup } from "@/app/components/Popup.tsx";
import {
  Button,
  Card,
  RejectionNotice,
  StatusNotice,
} from "@/app/components/ui.tsx";
import { useAction } from "@/app/lib/useAction.ts";
import { text } from "@/app/text.ts";

import { nicknameOf } from "./participants.ts";
import { SettingsForm } from "./SettingsForm.tsx";
import { teamFills } from "./teams.ts";

const Teams = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  margin: 1rem 0;

  section:first-child h3 {
    background: ${teamFills[0]};
  }
  section:last-child h3 {
    background: ${teamFills[1]};
  }
  h3 {
    text-align: center;
    border-radius: 0.6rem;
    margin: 0 0 0.5rem;
  }

  ul {
    display: grid;
    gap: 0.4rem;
    @media (min-width: 60em) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.6rem;
    }
    padding: 0.25rem 0.25rem 0.45rem;
    margin: 0;
    list-style: none;
  }

  li {
    overflow-wrap: anywhere;
  }
`;

type StepProps = {
  snapshot: Snapshot;
  send: Send;
  /** The settings form holds changes that the server has not seen. */
  unsaved: boolean;
};

export function CollectingCard({ snapshot, send, unsaved }: StepProps) {
  const { view } = snapshot;
  const { busy, done, rejection, run } = useAction(send);
  const counts = Object.values(view.submissionCounts);
  const missing = counts.filter((count) => count === 0).length;
  const needed = promptsNeeded(counts.length);
  const available = counts.reduce((sum, count) => sum + count, 0);
  const enough = available >= needed;

  return (
    <Card>
      <h2>{text.collecting.total(available)}</h2>
      <Teams>
        {view.teams.map((team, index) => (
          <section
            key={text.teamNames[index]}
            aria-label={text.teamNames[index]}
          >
            <h3>{text.teamNames[index]}</h3>
            <ul>
              {team.map((id) => (
                <li key={id}>
                  {nicknameOf(snapshot, id)}:{" "}
                  {text.collecting.sent(view.submissionCounts[id] ?? 0)}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </Teams>
      {enough ? (
        <p>
          {text.collecting.enough}
          {missing > 0 && ` ${text.collecting.missing(missing)}`}
        </p>
      ) : (
        <StatusNotice>{text.collecting.notEnough(needed)}</StatusNotice>
      )}
      {unsaved && <StatusNotice>{text.settings.unsaved}</StatusNotice>}
      <Button
        disabled={!enough || unsaved || busy || done}
        onClick={() =>
          void run({
            type: "fishbowl.lockPool",
            expectedVersion: view.version,
          })
        }
      >
        {busy ? text.confirming : text.collecting.lock}
      </Button>
      <p>
        <small>{text.collecting.lockHint}</small>
      </p>
      <RejectionNotice rejection={rejection} />
    </Card>
  );
}

const peek = keyframes`
  from {transform:translateY(130%) rotate(7deg);}
  70% {transform:translateY(-6%);}
  to {transform:translateY(0);}
`;

const Toast = styled.div`
  position: fixed;
  z-index: 8;
  bottom: max(1rem, env(safe-area-inset-bottom));
  right: 1rem;
  display: flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.25rem 1.2rem 0.25rem 0.6rem;
  background: var(--mint);
  border: var(--edge);
  border-radius: 2rem;
  box-shadow: var(--lift);
  font-weight: 700;
  pointer-events: none;
  animation: ${peek} 0.35s ease-out;
  &::before {
    content: "";
    width: 3.3rem;
    aspect-ratio: 1;
    margin-top: -1.3rem;
    background: url(/friends.webp) right center / 200% auto no-repeat;
  }
`;

function SavedToast() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), 2600);
    return () => window.clearTimeout(timer);
  }, []);
  return visible ? <Toast role="status">{text.settings.saved}</Toast> : null;
}

const Fields = styled.div`
  text-align: left;
  button[type="submit"] {
    width: 100%;
  }
`;

export function SettingsPopup({
  view,
  send,
  onEdited,
}: {
  view: View;
  send: Send;
  onEdited: (edited: boolean) => void;
}) {
  const { busy, done, rejection, run } = useAction(send);
  return (
    <Popup label={text.settings.title} title={text.settings.title}>
      <Fields>
        <SettingsForm
          // Start over from the stored values when they change.
          key={JSON.stringify(view.settings)}
          initial={view.settings}
          submitLabel={text.settings.save}
          busyLabel={text.confirming}
          busy={busy}
          onEdited={onEdited}
          onSubmit={(settings) =>
            void run({
              type: "fishbowl.configure",
              expectedVersion: view.version,
              settings,
            })
          }
        />
      </Fields>
      {done && <SavedToast />}
      <RejectionNotice rejection={rejection} />
    </Popup>
  );
}
