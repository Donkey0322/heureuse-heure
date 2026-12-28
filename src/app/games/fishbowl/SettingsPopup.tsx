import { useEffect, useState } from "react";
import styled, { keyframes } from "styled-components";

import type { Send } from "@/app/lib/useAction.ts";
import type { View } from "@/modules/games/fishbowl/view.ts";

import { RejectionNotice } from "@/app/components/ErrorNotice.tsx";
import { Popup } from "@/app/components/Popup.tsx";
import { useAction } from "@/app/lib/useAction.ts";
import { text } from "@/app/text.ts";

import { SettingsForm } from "./SettingsForm.tsx";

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
  form {
    display: grid;
  }
  button[type="submit"] {
    justify-self: center;
    font-size: 1.15rem;
  }
  @media (min-width: 60rem) and (min-height: 35rem) {
    button[type="submit"] {
      min-height: 3.7rem;
      padding-inline: 1.9rem;
      border-radius: 1.2rem;
      font-size: 1.6rem;
    }
  }
`;

export function SettingsPopup({
  view,
  players,
  send,
  onEdited,
}: {
  view: View;
  /** How many write names. */
  players: number;
  send: Send;
  onEdited: (edited: boolean) => void;
}) {
  const { busy, done, rejection, run } = useAction(send);
  return (
    <Popup label={text.settings.title} title={text.settings.title} width={52}>
      <Fields>
        <SettingsForm
          large
          describe={({ maxPrompts }) =>
            players > 0
              ? text.settings.inBowl(players, players * maxPrompts)
              : null
          }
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
