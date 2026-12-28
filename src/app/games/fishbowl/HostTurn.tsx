import { useState } from "react";
import styled, { keyframes } from "styled-components";

import type { Snapshot } from "./participants.ts";
import type { TurnView } from "@/modules/games/fishbowl/view.ts";

import { widthOf } from "@/utils/text.ts";

import { text } from "@/app/text.ts";

import { bounce } from "./bounce.ts";
import { MainCard, Peeking, Screen } from "./HostScreen.tsx";
import { Bowl, FULL } from "./NameBowl.tsx";
import { nicknameOf } from "./participants.ts";
import { Clock, RoundHeading } from "./Stage.tsx";
import { TeamBoard } from "./TeamBoard.tsx";
import { TeamIcon } from "./TeamIcon.tsx";
import { teamColors, teamFills } from "./teams.ts";
import { urgentColor, useSecondsLeft, wayOf } from "./useSecondsLeft.ts";

const Who = styled.p`
  && {
    margin: 0.5rem 1rem 0;
    font-size: min(1.9rem, 5cqw);
    white-space: nowrap;
  }
`;

const Halves = styled.div`
  display: flex;
  align-items: flex-end;
  justify-content: space-evenly;
  margin: 0.6rem 2cqw 0;
`;

/** Gentler than a bounce, which would stretch the ring over the name above. */
const settle = keyframes`
  from { transform: scale(0.88); }
  60% { transform: scale(1.03); }
`;

const Ring = styled.div`
  position: relative;
  width: 41cqw;
  aspect-ratio: 1;
  display: grid;
  place-items: center;
  animation: ${settle} 0.35s ease-out;
  > svg {
    position: absolute;
    inset: 0;
    overflow: visible;
  }
  /* Between the water and the fish. */
  [role="timer"] {
    position: relative;
  }
  > svg:last-child {
    pointer-events: none;
  }
  .water {
    transition:
      stroke-dasharray 1s linear,
      stroke 0.4s;
  }
  .fish {
    transition: transform 1s linear;
  }
`;

const RADIUS = 192;
/** From the top and back to it, against the way the fish swims. */
const circle = `M0-${RADIUS}A${RADIUS} ${RADIUS} 0 1 0 0 ${RADIUS}A${RADIUS} ${RADIUS} 0 1 0 0-${RADIUS}`;

/** The font size of one, two or three digits, so that they fill the ring. */
const digitSizes = ["23cqw", "18cqw", "13.5cqw"];

/** The fish is back at the top as the time runs out. */
function RingClock({ turn, seconds }: { turn: TurnView; seconds: number }) {
  const way = wayOf(turn, seconds);
  return (
    <Ring
      style={{
        ["--clock-size" as string]: digitSizes[String(seconds).length - 1],
      }}
    >
      <svg aria-hidden="true" viewBox="-235 -235 470 470" fill="none">
        <circle
          r={RADIUS}
          fill="#fffdf6"
          stroke="currentColor"
          strokeWidth={50}
        />
        <circle r={RADIUS} stroke="#f1e7d8" strokeWidth={39} />
        <path
          className="water"
          d={circle}
          pathLength={1}
          stroke={urgentColor(seconds) ? "var(--berry)" : "#8fd4ff"}
          strokeWidth={39}
          strokeDasharray={`${1 - way} 1`}
        />
      </svg>
      <Clock seconds={seconds} />
      <svg aria-hidden="true" viewBox="-235 -235 470 470">
        <g className="fish" style={{ transform: `rotate(${way * 360}deg)` }}>
          <image
            href="/swimming-fish.webp"
            x={-62}
            y={-RADIUS - 44}
            width={124}
            height={87}
          />
        </g>
      </svg>
    </Ring>
  );
}

const Left = styled.div`
  position: relative;
  width: 36cqw;
  padding-bottom: 1.6cqw;
  > svg {
    display: block;
    width: 100%;
  }
  && p {
    position: relative;
    display: flex;
    align-items: baseline;
    justify-content: center;
    gap: 0.3em;
    width: fit-content;
    margin: -0.15em auto 0;
    padding: 0 0.85em 0.1em;
    border: var(--edge);
    border-radius: 2em;
    background: #fffdf6;
    box-shadow: var(--lift);
    font-size: 3.6cqw;
    font-weight: 700;
    white-space: nowrap;
  }
  strong {
    font-size: 1.9em;
    font-variant-numeric: tabular-nums;
    line-height: 1.15;
    animation: ${bounce} 0.4s ease-out;
  }
`;

const leap = keyframes`
  from { opacity: 1; transform: translateY(9cqw) scale(0.7); }
  35% { opacity: 1; transform: translate(calc(var(--side) * 5cqw), -9cqw) rotate(calc(var(--side) * 20deg)); }
  80% { opacity: 1; }
  to { opacity: 0; transform: translate(var(--far), -4cqw) rotate(calc(var(--side) * 200deg)) scale(0.8); }
`;

/** On its way to the team that guessed it. Nobody may read it. */
const Leaping = styled.i`
  position: absolute;
  z-index: 2;
  top: 0;
  left: 38%;
  width: 24%;
  aspect-ratio: 1.4;
  border: var(--edge);
  border-radius: 0.4rem;
  opacity: 0;
  pointer-events: none;
  animation: ${leap} 0.9s ease-out;
`;

type LeftProps = { left: number; total: number; turn: TurnView };

function NamesLeft({ left, total, turn: { points, team } }: LeftProps) {
  const [seen, setSeen] = useState(points);
  const [leaping, setLeaping] = useState<number[]>([]);
  if (points !== seen) {
    setSeen(points);
    if (points > seen) setLeaping([...leaping, points]);
  }
  // A full bowl can only show so many, but it still has to become emptier.
  const papers = total > FULL ? Math.ceil((left / total) * FULL) : left;
  return (
    <Left>
      <Bowl papers={papers} landed={papers} />
      {leaping.map((point) => (
        <Leaping
          key={point}
          aria-hidden="true"
          style={{
            ["--side" as string]: team ? 1 : -1,
            // The bowl is at the right, so it is further to the first team.
            ["--far" as string]: team ? "24cqw" : "-72cqw",
            background: teamFills[team],
          }}
          onAnimationEnd={() =>
            setLeaping((all) => all.filter((other) => other !== point))
          }
        />
      ))}
      <p>
        <strong key={left}>{left}</strong> {text.play.namesLeft(left)}
      </p>
    </Left>
  );
}

type Props = {
  snapshot: Snapshot;
  turn: TurnView;
  serverNow: () => number;
};

/** The clock for the whole room, and what the team has guessed so far. */
export function HostTurn({ snapshot, turn, serverNow }: Props) {
  const { prompts } = snapshot.view;
  const seconds = useSecondsLeft(turn, serverNow);
  const name = nicknameOf(snapshot, turn.performerId);
  return (
    <Screen>
      <RoundHeading snapshot={snapshot} />
      <TeamBoard snapshot={snapshot}>
        <Peeking>
          <MainCard>
            <h2 style={{ background: teamFills[turn.team] }}>
              <TeamIcon team={turn.team} />{" "}
              {text.play.shout(text.teamNames[turn.team]!)}
            </h2>
            <Who
              style={{
                // The words after the name are about eight letters wide.
                fontSize: `min(1.9rem, 5cqw, ${92 / (widthOf(name) + 8)}cqw)`,
              }}
            >
              {seconds === 0 ? (
                text.play.timeUp
              ) : (
                <>
                  <span style={{ color: teamColors[turn.team] }}>{name}</span>{" "}
                  {text.play.givesClues}
                </>
              )}
            </Who>
            <Halves>
              <RingClock turn={turn} seconds={seconds} />
              <NamesLeft
                left={prompts.left}
                total={prompts.total}
                turn={turn}
              />
            </Halves>
          </MainCard>
        </Peeking>
      </TeamBoard>
    </Screen>
  );
}
