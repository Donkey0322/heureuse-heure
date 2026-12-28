import styled from "styled-components";

import type { Snapshot } from "./participants.ts";
import type { View } from "@/modules/games/fishbowl/view.ts";

import { Dots } from "@/app/components/Scenes.tsx";
import { NameCard, Television } from "@/app/components/Television.tsx";
import { text } from "@/app/text.ts";

import { bounce } from "./bounce.ts";
import { guestsOf, nicknameOf } from "./participants.ts";
import {
  Band,
  Facts,
  Frame,
  Inside,
  quiet,
  Role,
  Scene,
} from "./PhoneCard.tsx";
import { sideways } from "./PhoneTurn.tsx";
import { Sticker } from "./Sticker.tsx";

/** The phone before a match, while there is nothing to do but read the rules. */

const NEWEST = 3;

/** A phone with little room beside the pictures. */
const narrow = `(max-width: 23rem), ${sideways}`;

const Hero = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  text-align: center;
  > :first-child {
    width: 100%;
  }
  h2 {
    margin: 0;
    font-size: 2.6rem;
    line-height: 1.05;
  }
  && p {
    margin: 0.35rem 0 0;
    font-size: 1.15rem;
    font-weight: 600;
    line-height: 1.25;
  }
  @media (max-height: 42rem) {
    h2 {
      font-size: 2.1rem;
    }
    && p {
      margin-top: 0.1rem;
      font-size: 1.05rem;
    }
  }
  /* The friends on the television stay clear of the heading. */
  @media ${sideways} {
    padding-left: 6rem;
  }
`;

/** One line, which leaves out the names that do not fit. */
const Newest = styled.ul`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 1rem 0.4rem;
  /* Clear of the sticker. */
  max-width: 11.5rem;
  height: 2rem;
  margin: 0;
  padding: 0.2rem 0;
  overflow: hidden;
  list-style: none;
  li {
    max-width: 100%;
    padding: 0 0.6rem;
    border: 2.5px solid;
    border-radius: 0.65rem;
    background: #fffdf6;
    font-size: 0.95rem;
    font-weight: 600;
    line-height: 1.4;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    animation: ${bounce} 0.45s ease-out;
  }
`;

const Joined = styled(Sticker)`
  right: -1.9rem;
  bottom: -1.3rem;
  font-size: 0.9rem;
  strong {
    font-size: 1.85rem;
  }
  @media (max-width: 23rem) {
    right: -0.9rem;
    bottom: -2.1rem;
    scale: 0.85;
  }
`;

const Rules = styled.ol`
  margin: 0;
  padding: 0.2rem 0.85rem;
  border: var(--edge);
  border-radius: 1.5rem;
  background: #fffdf6;
  box-shadow: 0 0.3rem var(--ink);
  list-style: none;
  line-height: 1.2;
  > li {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    padding: 0.65rem 0;
  }
  > li + li {
    border-top: 3px solid #ecdfd2;
  }
  strong {
    font-size: 1.2rem;
  }
  && p {
    margin: 0.1rem 0 0;
    font-size: 0.97rem;
  }
  @media (max-height: 42rem) {
    > li {
      padding: 0.4rem 0;
    }
    strong {
      font-size: 1.1rem;
    }
  }
  @media ${narrow} {
    padding-inline: 0.65rem;
    > li {
      gap: 0.6rem;
    }
    && p {
      font-size: 0.86rem;
    }
  }
`;

const Icon = styled.i`
  flex: none;
  display: grid;
  place-items: center;
  width: 3.4rem;
  aspect-ratio: 1;
  border: var(--edge);
  border-radius: 1rem;
  overflow: hidden;
  svg {
    width: 68%;
    fill: none;
    stroke: currentColor;
    stroke-width: 3;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  img {
    width: 135%;
    max-width: none;
  }
  @media (max-height: 42rem) {
    width: 2.8rem;
  }
  @media ${narrow} {
    width: 2.5rem;
    border-radius: 0.8rem;
  }
`;

const Rounds = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  margin-top: 0.35rem;
  span {
    padding: 0 0.35rem;
    border: 2.5px solid;
    border-radius: 0.65rem;
    background: #fff3c4;
    font-size: 0.85rem;
    font-weight: 700;
    line-height: 1.35;
    white-space: nowrap;
  }
  @media ${narrow} {
    gap: 0.2rem;
    span {
      padding: 0 0.25rem;
      border-width: 2px;
      font-size: 0.75rem;
    }
  }
`;

const Paper = () => (
  <svg aria-hidden="true" viewBox="0 0 40 40">
    <path d="M6 9h22v24H6z" fill="#fffdf6" transform="rotate(-6 17 21)" />
    <path d="M11 17h10M12 23h7" />
    <path d="m21 27 12-14 4 4-12 13-6 2z" fill="var(--berry)" />
  </svg>
);

const Again = () => (
  <svg aria-hidden="true" viewBox="0 0 40 40" strokeWidth={4}>
    <path d="M8 18a12.5 12.5 0 0 1 22-6M32 22a12.5 12.5 0 0 1-22 6" />
    <path d="M31 5v8h-8M9 35v-8h8" />
  </svg>
);

/** No color of a team here, because these are for everyone. */
function HowItWorks({ settings }: { settings: View["settings"] }) {
  return (
    <Rules aria-label={text.lobby.rules}>
      <li>
        <Icon style={{ background: "var(--lemon)" }}>
          <Paper />
        </Icon>
        <div>
          <strong>{text.lobby.write(settings.maxPrompts)}</strong>
          <p>{text.lobby.writeHint}</p>
        </div>
      </li>
      <li>
        <Icon style={{ background: "#a9dcff" }}>
          <img src="/cheer.webp" alt="" />
        </Icon>
        <div>
          <strong>{text.lobby.play}</strong>
          <p>{text.lobby.playHint(settings.turnSeconds)}</p>
        </div>
      </li>
      <li>
        <Icon style={{ background: "var(--lilac)" }}>
          <Again />
        </Icon>
        <div>
          <strong>{text.lobby.rounds(text.rounds.length)}</strong>
          <Rounds>
            {text.rounds.map(({ name }) => (
              <span key={name}>{name}</span>
            ))}
          </Rounds>
        </div>
      </li>
    </Rules>
  );
}

const Soon = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  font-size: 1rem;
  font-weight: 600;
`;

const SmallDots = styled(Dots)`
  gap: 0.3rem;
  margin: 0;
  i {
    width: 0.7rem;
    border-width: 2px;
  }
`;

/** After joining. The name stays where the page before has shown it. */
export function GuestLobby({ snapshot }: { snapshot: Snapshot }) {
  const { me, view } = snapshot;
  const guests = guestsOf(snapshot);
  const newest = guests
    .filter(({ id }) => id !== me.id)
    .slice(-NEWEST)
    .reverse();
  return (
    <Frame title="Fishbowl">
      <Hero>
        <Television
          sticker={
            <Joined key={guests.length}>
              <strong>{guests.length}</strong> {text.lobby.haveJoined}
            </Joined>
          }
        >
          <NameCard nickname={nicknameOf(snapshot, me.id)} />
          {newest.length > 0 && (
            <Newest>
              {newest.map(({ id, nickname }) => (
                <li key={id}>{nickname}</li>
              ))}
            </Newest>
          )}
        </Television>
        <div>
          <h2>{text.lobby.youAreIn}</h2>
          <p>{text.lobby.findName}</p>
        </div>
      </Hero>
      <Facts>
        <HowItWorks settings={view.settings} />
        <Soon>
          {text.lobby.waiting}
          <SmallDots aria-hidden="true">
            <i />
            <i />
            <i />
          </SmallDots>
        </Soon>
      </Facts>
    </Frame>
  );
}

const Bar = styled.div`
  height: 1rem;
  margin-top: 0.4rem;
  border: var(--edge);
  border-radius: 0.6rem;
  background: #efe3d8;
  overflow: hidden;
  > div {
    height: 100%;
    background: var(--lemon);
    box-shadow: 3px 0 var(--ink);
    transition: width 0.5s ease-out;
  }
`;

/** For someone who came after the teams were locked. */
export function LateGuest({ snapshot: { view } }: { snapshot: Snapshot }) {
  const counts = Object.values(view.submissionCounts);
  const done = counts.filter((n) => n > 0).length;
  return (
    <Frame title="Fishbowl">
      <Role style={{ background: quiet }}>
        <Inside>
          <Scene $scene="bowl" />
          <div>
            <h2>{text.play.youWatch}</h2>
            <p>{text.play.nextGame}</p>
          </div>
        </Inside>
        <Band $calm>
          {text.collecting.written(done, counts.length)}
          <Bar aria-hidden="true">
            <div style={{ width: `${(100 * done) / counts.length}%` }} />
          </Bar>
        </Band>
      </Role>
      <Facts>
        <HowItWorks settings={view.settings} />
        <Soon>{text.lobby.startsSoon}</Soon>
      </Facts>
    </Frame>
  );
}
