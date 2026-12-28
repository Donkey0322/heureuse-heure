import { useState } from "react";
import styled, { keyframes } from "styled-components";

import type { Snapshot } from "./participants.ts";
import type { Send } from "@/app/lib/useAction.ts";
import type { View } from "@/modules/games/fishbowl/view.ts";

import { Popup } from "@/app/components/Popup.tsx";
import { Button } from "@/app/components/ui.tsx";
import { useAboveKeyboard } from "@/app/lib/useAboveKeyboard.ts";
import { useAction } from "@/app/lib/useAction.ts";
import { text } from "@/app/text.ts";

import { bounce } from "./bounce.ts";
import { NameForm } from "./NameForm.tsx";
import { nicknameOf } from "./participants.ts";
import { Facts, Frame, Inside, Role, Scene } from "./PhoneCard.tsx";
import { sideways } from "./PhoneTurn.tsx";
import { Sticker } from "./Sticker.tsx";
import { teamFills, teamIcons } from "./teams.ts";

/** The phone of a player while everyone fills the bowl. */

type Stored = View["ownSubmissions"][number];

const Teammates = styled.span`
  font-weight: 500;
`;

const Desk = styled(Role)`
  position: relative;
  /* Lets a name fall out of the card. */
  overflow: visible;
  z-index: 1;
`;

const Writing = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 0.8rem 1rem 1.1rem;
  h2 {
    margin: 0;
    font-size: 2.3rem;
    line-height: 1.05;
    animation: ${bounce} 0.5s ease-out;
  }
  && p {
    margin: 0.35rem 0 0;
    font-size: 1.1rem;
    font-weight: 600;
    line-height: 1.25;
    text-wrap: balance;
  }
  @media (max-height: 42rem) {
    h2 {
      font-size: 1.9rem;
    }
    && p {
      margin-top: 0.15rem;
      font-size: 1rem;
    }
  }
`;

const Count = styled(Sticker)`
  top: -1.4rem;
  right: -1.2rem;
  width: 4.9rem;
  font-size: 0.85rem;
  strong {
    font-size: 1.65rem;
  }
  @media (max-width: 23rem) {
    top: -2.1rem;
    right: -1.5rem;
    scale: 0.8;
  }
  @media ${sideways} {
    top: -0.5rem;
  }
`;

const fall = keyframes`
  from { opacity: 1; transform: none; }
  30% { transform: translateY(-1.2rem) scale(0.8, 0.45) rotate(-5deg); }
  85% { opacity: 1; }
  to { opacity: 0; transform: translate(var(--right), var(--down)) scale(0.3, 0.2) rotate(14deg); }
`;

/** A name on its way out of the card and to the own names. */
const Falling = styled.div`
  --right: 0;
  --down: 60%;
  position: absolute;
  z-index: 2;
  inset: 0;
  display: grid;
  place-items: center;
  pointer-events: none;
  opacity: 0;
  animation: ${fall} 0.6s ease-in;
  span {
    display: grid;
    place-items: center;
    width: 86%;
    height: 9rem;
    padding: 0 1rem;
    border: var(--edge);
    border-radius: 0.9rem;
    background: var(--lemon);
    font-size: 1.7rem;
    font-weight: 700;
    line-height: 1.15;
  }
  @media ${sideways} {
    --right: 75%;
    --down: 0;
  }
`;

const Own = styled.section`
  padding: 0.6rem 0.9rem 0.85rem;
  border: var(--edge);
  border-radius: 1.5rem;
  background: #fffdf6;
  box-shadow: 0 0.3rem var(--ink);
  /* Only its own, because the dialogs are in here as well. */
  > header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.97rem;
    font-weight: 600;
  }
  > header h2 {
    margin: 0;
    font-size: 1.12rem;
  }
  > ul {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.55rem 0.42rem;
    margin: 0.6rem 0 0;
    padding: 0;
    list-style: none;
  }
  > ul > li {
    max-width: 100%;
  }
`;

const Icon = styled.svg.attrs({ "aria-hidden": true, viewBox: "0 0 24 24" })`
  flex: none;
  width: 1.05rem;
  vertical-align: -0.12rem;
  fill: none;
  stroke: currentColor;
  stroke-width: 3;
  stroke-linejoin: round;
`;

/** Not there before the falling name has arrived. */
const land = keyframes`
  from { opacity: 0; transform: scale(0.6, 1.25) rotate(-7deg); }
  30% { opacity: 1; transform: scale(1.14, 0.86) rotate(4deg); }
  65% { transform: scale(0.96, 1.07); }
`;

/** As tall as a finger needs. */
const Slip = styled(Button)`
  display: flex;
  align-items: center;
  gap: 0.35rem;
  max-width: 100%;
  min-height: 2.75rem;
  padding: 0 0.7rem;
  border-radius: 0.75rem;
  box-shadow: 0 0.18rem var(--ink);
  font-size: 1.05rem;
  animation: ${land} 0.4s 0.5s ease-out backwards;
  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

const Place = styled.li<{ $many: boolean }>`
  width: ${({ $many }) => ($many ? "1.5rem" : "16%")};
  height: ${({ $many }) => ($many ? 1.5 : 2.2)}rem;
  align-self: center;
  border: 3px dashed #b9a5b1;
  border-radius: ${({ $many }) => ($many ? 0.45 : 0.7)}rem;
`;

const Others = styled.div`
  text-align: center;
  font-size: 1rem;
  font-weight: 600;
`;

const Pencil = () => (
  <Icon>
    <path d="m4 20 1-5L16 4l4 4L9 19z" />
  </Icon>
);

const Lock = () => (
  <Icon>
    <path d="M7 11V8a5 5 0 0 1 10 0v3" />
    <rect x="4" y="11" width="16" height="11" rx="3" fill="#ffd235" />
  </Icon>
);

/** Goes away once the new name arrives, because its slip is mounted again. */
function ChangeName({ stored, send }: { stored: Stored; send: Send }) {
  const [value, setValue] = useState(stored.text);
  const action = useAction(send);
  return (
    <NameForm
      slot={stored.slot}
      value={value}
      onChange={setValue}
      action={action}
      waiting={action.busy || action.done}
      label={text.collecting.change}
      stored={stored.text}
      onSubmit={(name) =>
        void action.run({
          type: "fishbowl.submit",
          slot: stored.slot,
          expectedRevision: stored.revision,
          text: name,
        })
      }
    />
  );
}

type OwnProps = { own: Stored[]; maximum: number; send: Send };

function OwnNames({ own, maximum, send }: OwnProps) {
  return (
    <Own>
      <header>
        <h2>{text.collecting.own}</h2>
        <div>
          <Lock /> {text.collecting.onlyYou}
        </div>
      </header>
      <ul>
        {own.map((stored) => (
          <li key={`${stored.slot}:${stored.revision}`}>
            <Popup
              high
              fresh
              opener={Slip}
              title={text.collecting.changeName}
              label={
                <>
                  <span>{stored.text}</span>
                  <Pencil />
                </>
              }
            >
              <ChangeName stored={stored} send={send} />
            </Popup>
          </li>
        ))}
        {Array.from({ length: maximum - own.length }, (_, index) => (
          <Place key={index} aria-hidden="true" $many={maximum > 5} />
        ))}
      </ul>
    </Own>
  );
}

type Props = { snapshot: Snapshot; send: Send };

export function WriteNames({ snapshot, send }: Props) {
  const { me, view } = snapshot;
  const { maxPrompts } = view.settings;
  const own = view.ownSubmissions;
  const [before] = useState(own.length);
  // Stays the same form for every name, so that the keyboard stays open.
  const [value, setValue] = useState("");
  const [sent, setSent] = useState<number | null>(null);
  const action = useAction(send);
  const slots = Array.from({ length: maxPrompts }, (_, slot) => slot);
  const empty = slots.find((slot) => !own.some((each) => each.slot === slot));
  const { form, room } = useAboveKeyboard(action.rejection);

  if (sent !== null && own.some(({ slot }) => slot === sent)) {
    setSent(null);
    setValue("");
  }

  const team = view.teams.findIndex((ids) => ids.includes(me.id));
  const teammates = view.teams[team]!.filter((id) => id !== me.id)
    .map((id) => nicknameOf(snapshot, id))
    .join(", ");
  const counts = Object.values(view.submissionCounts);
  const title = own.length ? text.collecting.another : text.collecting.writeOne;

  return (
    <div style={{ paddingBottom: room }}>
      <Frame
        fill={teamFills[team]}
        title={
          <>
            <span aria-hidden="true">{teamIcons[team]}</span>{" "}
            {text.teamNames[team]}{" "}
            <Teammates>· {text.collecting.teammates(teammates)}</Teammates>
          </>
        }
      >
        <Desk style={{ background: teamFills[team] }}>
          {empty === undefined ? (
            <Inside>
              <Scene $scene="bowl" />
              <div>
                <h2>{text.collecting.allDone}</h2>
                <p>{text.collecting.wait}</p>
              </div>
            </Inside>
          ) : (
            <Writing>
              <h2 key={title}>{title}</h2>
              <p>
                {own.length ? text.collecting.orWait : text.collecting.howTo}
              </p>
              <NameForm
                formRef={form}
                slot={empty}
                value={value}
                onChange={setValue}
                action={action}
                waiting={sent !== null && (action.busy || action.done)}
                label={text.collecting.drop}
                onSubmit={(name) => {
                  setSent(empty);
                  void action.run({
                    type: "fishbowl.submit",
                    slot: empty,
                    expectedRevision: 0,
                    text: name,
                  });
                }}
                sticker={
                  <Count key={empty}>
                    <strong>{empty + 1}</strong>{" "}
                    {text.collecting.ofMaximum(maxPrompts)}
                  </Count>
                }
              />
            </Writing>
          )}
          {own.length > before && (
            <Falling key={own.length} aria-hidden="true">
              <span>{own.at(-1)!.text}</span>
            </Falling>
          )}
        </Desk>
        <Facts>
          <OwnNames own={own} maximum={maxPrompts} send={send} />
          <Others>
            {text.collecting.written(
              counts.filter((n) => n > 0).length,
              counts.length
            )}
          </Others>
        </Facts>
      </Frame>
    </div>
  );
}
