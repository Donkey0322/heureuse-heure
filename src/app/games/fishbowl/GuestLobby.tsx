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
import { Icon, Rounds } from "./RuleParts.tsx";
import { RulePicture } from "./RulePicture.tsx";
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

function HowItWorks({ settings }: { settings: View["settings"] }) {
  return (
    <Rules aria-label={text.lobby.rules}>
      <li>
        <Icon style={{ background: "var(--lemon)" }}>
          <RulePicture name="write" />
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
          <RulePicture name="rounds" />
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
    <Frame title={text.games.fishbowl.title}>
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
    <Frame title={text.games.fishbowl.title}>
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
