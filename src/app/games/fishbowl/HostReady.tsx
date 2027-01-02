import styled from "styled-components";

import type { Snapshot } from "./participants.ts";
import type { View } from "@/modules/games/fishbowl/view.ts";
import type { ReactNode } from "react";

import { widthOf } from "@/utils/text.ts";

import { text } from "@/app/text.ts";

import { bounce } from "./bounce.ts";
import { MainCard, Peeking, Screen, Tools } from "./HostScreen.tsx";
import { nicknameOf } from "./participants.ts";
import { Picture, TipPicture } from "./RulePicture.tsx";
import { RoundHeading } from "./Stage.tsx";
import { TeamBoard } from "./TeamBoard.tsx";
import { TeamIcon } from "./TeamIcon.tsx";
import { teamColors, teamFills } from "./teams.ts";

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
  ${Picture} {
    width: 2.7em;
    /* The pictures have some room around them already. */
    margin: -0.3em;
  }
`;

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
              <TeamIcon team={next.team} />{" "}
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
            <p>
              {next.secondsLeft === null
                ? text.play.startOnPhone
                : text.play.goOnPhone(next.secondsLeft)}
            </p>
            <Tips>
              {text.rounds[round]!.tips.map((tip, index) => (
                <li key={tip}>
                  <TipPicture round={round} index={index} />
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
