import styled from "styled-components";

import type { Snapshot } from "./participants.ts";
import type { View } from "@/modules/games/fishbowl/view.ts";
import type { ReactNode } from "react";

import { Card, Friends } from "@/app/components/ui.tsx";
import { text } from "@/app/text.ts";

import { bounce } from "./bounce.ts";
import { nicknameOf } from "./participants.ts";
import { RoundHeading } from "./Stage.tsx";
import { TeamBoard } from "./TeamBoard.tsx";
import { teamColors, teamFills, teamIcons } from "./teams.ts";

/** Fills the screen, so that the host's tools stay at its lower edge. */
const Screen = styled.div`
  display: flex;
  flex-direction: column;
  @media (min-width: 75rem) {
    min-height: calc(100svh - clamp(1rem, 3vh, 3rem) - 1.5rem);
  }
`;

/** The friends look over the card from behind. */
const Peeking = styled(Friends)`
  --friend-size: 8.8rem;
  &::before,
  &::after {
    z-index: -1;
    bottom: auto;
    top: -6.4rem;
  }
  &::before {
    right: auto;
    left: 3%;
    rotate: -5deg;
  }
  &::after {
    left: auto;
    right: 3%;
    rotate: 5deg;
  }
  @media (max-width: 56rem) {
    &::before,
    &::after {
      display: none;
    }
  }
`;

const Next = styled(Card)`
  container-type: inline-size;
  padding: 0 0 1.5rem;
  border-radius: 1.8rem;
  text-align: center;
  animation: ${bounce} 0.5s ease-out;
  h2 {
    margin: 0;
    padding: 0.5rem 1rem;
    border-bottom: var(--edge);
    border-radius: calc(1.8rem - var(--edge-width))
      calc(1.8rem - var(--edge-width)) 0 0;
    font-size: clamp(1.3rem, 5cqw, 1.8rem);
  }
  p {
    margin: 0;
    font-size: clamp(1.1rem, 4cqw, 1.45rem);
    font-weight: 600;
  }
`;

const Name = styled.div`
  padding: 0.12em 2cqw 0.06em;
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.12;
  overflow-wrap: anywhere;
`;

const Tips = styled.ul`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.75rem 1.2rem;
  margin: 1.2rem 1rem 0;
  padding: 0;
  list-style: none;
  li {
    display: flex;
    align-items: center;
    gap: 0.9rem;
    padding: 0.6rem 1.4rem 0.6rem 1rem;
    border: var(--edge);
    border-radius: 1.25rem;
    background: var(--lilac);
    font-size: clamp(1.2rem, 4.3cqw, 1.85rem);
    font-weight: 700;
    line-height: 1.1;
  }
  svg {
    flex: none;
    width: 2.1em;
    fill: none;
    stroke: currentColor;
    stroke-width: 5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
`;

const Tools = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.5rem 0.8rem;
  margin-top: auto;
  padding-top: 1.2rem;
  text-align: center;
  > span {
    color: #76596e;
    font-size: 1rem;
    font-weight: 600;
  }
`;

const no = (
  <>
    <path d="M14 14 86 86" stroke="#fffdf6" strokeWidth="17" />
    <path d="M14 14 86 86" stroke="#d3265f" strokeWidth="9" />
  </>
);
const bubble = (
  <path
    fill="#fffdf6"
    d="M25 16H75Q90 16 90 31V54Q90 69 75 69H50L30 87V69H25Q10 69 10 54V31Q10 16 25 16Z"
  />
);
const talking = <path d="M29 35H71M29 50H56" />;

const sayAnything = (
  <>
    {bubble}
    {talking}
  </>
);
const notTheName = (
  <>
    <rect fill="#fffdf6" x="9" y="24" width="82" height="54" rx="12" />
    <path d="M36 24V15H64V24M27 60Q27 48 37 48T47 60M59 45H76M59 58H70" />
    <circle cx="37" cy="41" r="5" />
    {no}
  </>
);
const oneWord = (
  <>
    {bubble}
    <path d="M42 33 52 26V58M42 58H62" strokeWidth="7" />
  </>
);
const again = (
  <path d="M18 46Q22 20 50 20 68 20 80 35M82 15V36H61M82 54Q78 80 50 80 32 80 20 65M18 85V64H39" />
);
const noWords = (
  <>
    {sayAnything}
    {no}
  </>
);
const noSounds = (
  <>
    <path fill="#fffdf6" d="M10 37H27L50 17V83L27 63H10Z" />
    <path d="M64 36Q74 50 64 64M77 24Q95 50 77 76" />
    {no}
  </>
);
/** One picture for each tip of each round. */
const pictures = [
  [sayAnything, notTheName],
  [oneWord, again],
  [noWords, noSounds],
];

/** Roughly how many times its font size a name is wide. */
const widthOf = (name: string) =>
  Array.from(name).reduce(
    (sum, letter) =>
      sum +
      (/[ -~À-ɏ]/.test(letter) ? (/[A-Zmw@%]/.test(letter) ? 0.85 : 0.6) : 1.1),
    0
  );

type Props = {
  snapshot: Snapshot;
  next: NonNullable<View["next"]>;
  /** What only the host needs. */
  children: ReactNode;
};

/** Tells the whole room whose turn it is, and what is allowed. */
export function HostReady({ snapshot, next, children }: Props) {
  const { round } = snapshot.view;
  const name = nicknameOf(snapshot, next.performerId);
  return (
    <Screen>
      <RoundHeading snapshot={snapshot} ready />
      <TeamBoard snapshot={snapshot} ready>
        <Peeking>
          <Next key={next.performerId}>
            <h2 style={{ background: teamFills[next.team] }}>
              <span aria-hidden="true">{teamIcons[next.team]}</span>{" "}
              {text.play.youGuess(text.teamNames[next.team]!)}
            </h2>
            <Name
              style={{
                color: teamColors[next.team],
                fontSize: `min(8.2rem, 34cqw, ${90 / widthOf(name)}cqw)`,
              }}
            >
              {name}
            </Name>
            <p>{text.play.startOnPhone}</p>
            <Tips>
              {text.rounds[round]!.tips.map((tip, index) => (
                <li key={tip}>
                  <svg aria-hidden="true" viewBox="0 0 100 100">
                    {pictures[round]![index]}
                  </svg>
                  {tip}
                </li>
              ))}
            </Tips>
          </Next>
        </Peeking>
      </TeamBoard>
      <Tools>
        <span>{text.play.forHost}</span>
        {children}
      </Tools>
    </Screen>
  );
}
