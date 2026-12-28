import { useEffect, useState } from "react";
import styled, { keyframes } from "styled-components";

import type { Send } from "@/app/lib/useAction.ts";
import type { View } from "@/modules/games/fishbowl/view.ts";

import { RejectionNotice } from "@/app/components/ErrorNotice.tsx";
import { Popup } from "@/app/components/Popup.tsx";
import { useAction } from "@/app/lib/useAction.ts";
import { text } from "@/app/text.ts";

import { SettingsForm } from "./SettingsForm.tsx";

const pop = keyframes`
  from { transform: scale(0.85); }
  60% { transform: scale(1.06); }
`;

/** Looks like the button that it covers. */
const Done = styled.div`
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  border: var(--edge);
  border-radius: 1rem;
  background: #dff1ff;
  font-size: 1.15rem;
  font-weight: 700;
  /* Whoever taps it means the button. */
  pointer-events: none;
  animation: ${pop} 0.3s ease-out;
  svg {
    width: 1.2em;
    fill: none;
    stroke: currentColor;
    stroke-width: 3.6;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  @media (min-width: 60rem) and (min-height: 35rem) {
    border-radius: 1.2rem;
    font-size: 1.6rem;
  }
`;

function Saved() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), 2600);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    visible && (
      <Done role="status">
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path d="M4 13l5.5 5.5L20 6" />
        </svg>
        {text.settings.saved}
      </Done>
    )
  );
}

const Fields = styled.div`
  text-align: left;
  form {
    display: grid;
  }
  form > :last-child {
    justify-self: center;
  }
  button[type="submit"] {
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
  /** Something changed since the last save. */
  const [touched, setTouched] = useState(false);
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
          confirmation={done && !touched && <Saved />}
          onEdited={(edited) => {
            setTouched(true);
            onEdited(edited);
          }}
          onSubmit={(settings) => {
            setTouched(false);
            void run({
              type: "fishbowl.configure",
              expectedVersion: view.version,
              settings,
            });
          }}
        />
      </Fields>
      <RejectionNotice rejection={rejection} />
    </Popup>
  );
}
