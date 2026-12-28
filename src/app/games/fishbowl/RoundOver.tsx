import { useEffect, useRef, useState } from "react";
import styled, { keyframes } from "styled-components";

import type { View } from "@/modules/games/fishbowl/view.ts";

import { Title } from "@/app/components/ui.tsx";
import { text } from "@/app/text.ts";

import { bounce } from "./bounce.ts";
import { Score, Team } from "./TeamBoard.tsx";
import { teamFills, teamIcons } from "./teams.ts";

/** Long enough to enjoy, and over before the next player is ready. */
const SHOW_MS = 4000;
/** The old points stay this long, so that everyone sees them rise. */
const RISE_MS = 900;

const appear = keyframes`from { opacity: 0; }`;

/** Light from behind whatever there is to celebrate. */
export const Rays = styled.div`
  position: absolute;
  inset: 0;
  z-index: -1;
  background: repeating-conic-gradient(
    from 4.5deg at var(--center, 50%) 60%,
    #ffe57380 0 9deg,
    transparent 0 18deg
  );
  animation: ${appear} 0.4s ease-out;
`;

const Screen = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-evenly;
  gap: 1rem;
  min-height: calc(100svh - 7rem);
  @media (min-width: 75rem) {
    min-height: calc(100svh - clamp(1rem, 3vh, 3rem) - 1.5rem);
  }
  h1 {
    font-size: min(6.2rem, 11vw);
    line-height: 1.05;
    animation: ${bounce} 0.6s ease-out;
  }
`;

const Podium = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  align-items: center;
  gap: 1.5rem;
  width: 100%;
  > :nth-child(2) {
    grid-row: 1;
    grid-column: 1 / -1;
  }
  @media (min-width: 56rem) {
    grid-template-columns: 1fr 1.5fr 1fr;
    > :nth-child(2) {
      grid-column: 2;
    }
  }
`;

const Points = styled.div<{ $best: boolean }>`
  position: relative;
  --score-size: ${({ $best }) => ($best ? "10rem" : "8rem")};
  section {
    padding-bottom: 1rem;
  }
`;

const Earned = styled.div`
  position: absolute;
  top: 30%;
  right: -1.2rem;
  padding: 0 1.1rem;
  border: var(--edge);
  border-radius: 2rem;
  background: var(--lemon);
  box-shadow: var(--lift);
  font-size: min(2.5rem, 9vw);
  font-weight: 700;
  rotate: 9deg;
  animation: ${bounce} 0.5s ease-out;
`;

const Rise = styled.span`
  display: inline-block;
  animation: ${bounce} 0.5s ease-out;
`;

const Bowl = styled.div`
  position: relative;
  isolation: isolate;
  width: min(100%, 23rem, 60vw);
  margin: auto;
  aspect-ratio: 1;
  /* Above the slips, which fall in from behind. */
  &::after {
    content: "";
    position: absolute;
    inset: 0;
    background: url(/scenes.webp) 100% 0 / 300% 200% no-repeat;
  }
`;

const fall = keyframes`
  0% { opacity: 0; transform: translate(var(--x), calc(var(--y) - 3rem)); }
  20%, 45% { opacity: 1; transform: translate(var(--x), var(--y)) rotate(var(--turn)); }
  85% { opacity: 1; }
  100% { opacity: 0; transform: translate(0, 0) rotate(0) scale(.5); }
`;

/** Lies behind the friends, and vanishes where the bowl opens. */
const Slip = styled.i`
  position: absolute;
  top: 50%;
  left: 42%;
  width: 16%;
  aspect-ratio: 1.35;
  border: var(--edge);
  border-radius: 0.4rem;
  transform: translate(var(--x), var(--y)) rotate(var(--turn));
  animation: ${fall} 1.5s ease-in infinite both;
`;

const slips = [
  ["-13rem", "-5rem", "-24deg", "lemon"],
  ["12.5rem", "-6rem", "22deg", "berry"],
  ["-8.5rem", "-9.5rem", "14deg", "lilac"],
  ["9rem", "-10rem", "-13deg", "lemon"],
  ["-13.5rem", "0.5rem", "12deg", "berry"],
  ["13.5rem", "0rem", "-17deg", "lilac"],
] as const;

const Back = styled.p`
  && {
    margin: 0;
  }
  padding: 0.4rem 1.8rem;
  border: var(--edge);
  border-radius: 2rem;
  background: #fffdf6;
  box-shadow: var(--lift);
  font-size: min(1.75rem, 4.6vw);
  font-weight: 700;
  text-align: center;
`;

type Props = {
  view: View;
  /** The round that has just ended. */
  round: number;
  onDone: () => void;
};

/** A short celebration on the shared screen, before the next round. */
export function RoundOver({ view, round, onDone }: Props) {
  const [risen, setRisen] = useState(false);
  const done = useRef(onDone);
  useEffect(() => void (done.current = onDone));
  useEffect(() => {
    const rise = setTimeout(() => setRisen(true), RISE_MS);
    const end = setTimeout(() => done.current(), SHOW_MS);
    return () => {
      clearTimeout(rise);
      clearTimeout(end);
    };
  }, []);

  const earned = view.roundScores[round]!;
  const [first, second] = view.teams.map((_, team) => {
    const points = earned[team]!;
    const total = view.scores[team]!;
    return (
      <Points key={team} $best={points === Math.max(...earned)}>
        <Team
          aria-label={`${text.play.score}: ${text.teamNames[team]}`}
          $color={teamFills[team]!}
          $playing={false}
        >
          <h2>
            <span aria-hidden="true">{teamIcons[team]}</span>{" "}
            {text.teamNames[team]}
          </h2>
          <Score role="status">
            {risen ? <Rise>{total}</Rise> : total - points}
          </Score>
        </Team>
        {risen && points > 0 && <Earned>+{points}</Earned>}
      </Points>
    );
  });
  return (
    <Screen>
      <Rays />
      <Title>{text.result.roundOver(round + 1)}!</Title>
      <Podium>
        {first}
        <Bowl aria-hidden="true">
          {slips.map(([x, y, turn, color], index) => (
            <Slip
              key={x}
              style={{
                ["--x" as string]: x,
                ["--y" as string]: y,
                ["--turn" as string]: turn,
                background: `var(--${color})`,
                animationDelay: `${0.3 + index * 0.17}s`,
              }}
            />
          ))}
        </Bowl>
        {second}
      </Podium>
      <Back>{text.result.backInBowl(view.prompts.total)}</Back>
    </Screen>
  );
}
