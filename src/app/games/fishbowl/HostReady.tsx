import styled from "styled-components";

import type { Snapshot } from "./participants.ts";
import type { View } from "@/modules/games/fishbowl/view.ts";
import type { ReactNode } from "react";

import { widthOf } from "@/utils/text.ts";

import { text } from "@/app/text.ts";

import { bounce } from "./bounce.ts";
import { MainCard, Peeking, Screen, Tools } from "./HostScreen.tsx";
import { nicknameOf } from "./participants.ts";
import { RoundHeading } from "./Stage.tsx";
import { TeamBoard } from "./TeamBoard.tsx";
import { teamColors, teamFills, teamIcons } from "./teams.ts";

const Next = styled(MainCard)`
  animation: ${bounce} 0.5s ease-out;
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
  margin: 0.8rem 1rem 0;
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
      <TeamBoard snapshot={snapshot}>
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
