import { useState } from "react";
import styled, { keyframes } from "styled-components";

import { text } from "@/app/text.ts";

import { bounce } from "./bounce.ts";
import { teamFills } from "./teams.ts";

const Scene = styled.div`
  position: relative;
  container-type: inline-size;
  width: min(100%, 25.5rem, 62vw);
  margin: auto;
  aspect-ratio: 62 / 68;
  > svg {
    position: absolute;
    bottom: 5.5%;
    width: 100%;
  }
`;

/** Leans on the edge of the bowl. The image goes on below the paws. */
const Friend = styled.div<{ $right?: boolean }>`
  position: absolute;
  top: -2.3%;
  left: ${({ $right }) => ($right ? "45.8%" : "3.5%")};
  width: 51.6%;
  aspect-ratio: 1;
  clip-path: inset(0 0 21% 0);
  background: url(/friends.webp) ${({ $right }) => ($right ? "right" : "left")}
    center / 200% auto no-repeat;
`;

const Total = styled.p`
  && {
    position: absolute;
    bottom: 0;
    left: 50%;
    display: flex;
    align-items: baseline;
    gap: 0.35em;
    margin: 0;
    translate: -50%;
  }
  padding: 0 1em 0.1em;
  border: var(--edge);
  border-radius: 2em;
  background: #fffdf6;
  box-shadow: var(--lift);
  font-size: 6.7cqw;
  font-weight: 700;
  white-space: nowrap;
  strong {
    font-size: 2.2em;
    font-variant-numeric: tabular-nums;
    line-height: 1.12;
    animation: ${bounce} 0.5s ease-out;
  }
`;

const sink = keyframes`
  from { opacity: 0; transform: translateY(-150px); }
  35% { opacity: 1; }
`;

const Paper = styled.g`
  animation: ${sink} 0.7s 0.75s ease-in backwards;
`;

const fly = keyframes`
  from { opacity: 0; transform: translate(calc(var(--side) * 70cqw), 14cqw) rotate(calc(var(--side) * 40deg)); }
  20% { opacity: 1; }
  60% { transform: translate(calc(var(--side) * 16cqw), -14cqw) rotate(calc(var(--side) * -14deg)); }
  90% { opacity: 1; }
  to { opacity: 0; transform: translate(0, 17cqw) scale(.75); }
`;

/** On its way from its team to the bowl. Nobody may read it. */
const Flying = styled.i`
  position: absolute;
  z-index: 2;
  top: 12%;
  left: 42.5%;
  width: 15%;
  aspect-ratio: 1.4;
  border: var(--edge);
  border-radius: 0.4rem;
  opacity: 0;
  animation: ${fly} 0.9s ease-in-out;
`;

const glass =
  "M95 48C-5 115-8 320 95 400Q125 425 180 425H420Q475 425 505 400C608 320 605 115 505 48Z";
const papers = ["#fff1a8", "#ffc4da", "#e0ccff", "#c3f5e3", "#fffdf6"];
/** From the bottom: how many lie side by side, and how far they reach. */
const layers = [
  [6, 195],
  [6, 215],
  [6, 225],
  [6, 215],
  [5, 195],
] as const;

/** The same for each paper every time, though it looks random. */
const scatter = (seed: number) => ((seed * 7919) % 23) / 11 - 1;

/** Where each paper lies. After the last one, the bowl looks full. */
const pile = layers.flatMap(([across, reach], layer) =>
  Array.from({ length: across }, (_, index) => {
    const seed = layer * 7 + index + 1;
    // Starts in the middle, so that a few papers do not lie at one side.
    const middle = (across - 1) / 2;
    const step = Math.ceil(index / 2) * (index % 2 ? 1 : -1);
    const place = Math.floor(middle) + step;
    return {
      x: 300 + ((place - middle) * 2 * reach) / across + scatter(seed) * 9,
      y: 332 - layer * 46 + scatter(seed * 3) * 9,
      turn: scatter(seed * 5) * 24,
      color: papers[(index * 2 + layer * 3) % papers.length],
    };
  })
);

/** More papers than this look the same. */
export const FULL = pile.length;

type BowlProps = {
  papers: number;
  /** How many of them just lie there. The others sink in. */
  landed: number;
};

export const Bowl = ({ papers, landed }: BowlProps) => (
  <svg aria-hidden="true" viewBox="-10 0 620 440">
    <clipPath id="bowl">
      <path d={glass} />
    </clipPath>
    <path d={glass} fill="#dff4ff" />
    <g clipPath="url(#bowl)">
      <path d="M-20 112H640V440H-20Z" fill="#a9dcff" />
      <path
        d="M-20 112Q70 96 150 112T310 112T470 112T640 112V142H-20Z"
        fill="#c6e9ff"
      />
      {pile.slice(0, papers).map(({ x, y, turn, color }, index) => {
        const paper = (
          <rect
            x={-46}
            y={-33}
            width={92}
            height={66}
            rx={8}
            fill={color}
            stroke="currentColor"
            strokeWidth={4}
            transform={`translate(${x} ${y}) rotate(${turn})`}
          />
        );
        return index < landed ? (
          <g key={index}>{paper}</g>
        ) : (
          <Paper key={index}>{paper}</Paper>
        );
      })}
      <path d="M-20 112H640V440H-20Z" fill="#8fd0ff" opacity={0.2} />
    </g>
    <g fill="none" stroke="#fff" strokeLinecap="round">
      <path d="M52 180Q58 132 92 106" strokeWidth={20} />
      <path d="M46 222h.1" strokeWidth={20} />
    </g>
    <g stroke="currentColor" strokeWidth={9} strokeLinejoin="round">
      <path d={glass} fill="none" />
      <rect x={68} y={18} width={464} height={44} rx={22} fill="#c6e9ff" />
    </g>
    <path d="M96 33H330" stroke="#fff" strokeWidth={9} strokeLinecap="round" />
  </svg>
);

/** Fills up with every name that arrives, without telling any of them. */
export function NameBowl({ byTeam }: { byTeam: readonly number[] }) {
  const total = byTeam.reduce((sum, names) => sum + names, 0);
  // What was there before this screen opened just lies there.
  const [initial] = useState(total);
  const [seen, setSeen] = useState(byTeam);
  const [flights, setFlights] = useState<{ id: string; team: number }[]>([]);
  if (byTeam.some((names, team) => names !== seen[team])) {
    setSeen(byTeam);
    const arrived = byTeam.flatMap((names, team) =>
      Array.from({ length: Math.max(0, names - seen[team]!) }, (_, index) => ({
        id: `${team}-${names - index}`,
        team,
      }))
    );
    setFlights([...flights, ...arrived]);
  }

  return (
    <Scene>
      <Bowl papers={total} landed={initial} />
      <Friend />
      <Friend $right />
      {flights.map(({ id, team }) => (
        <Flying
          key={id}
          aria-hidden="true"
          style={{
            ["--side" as string]: team ? 1 : -1,
            background: teamFills[team],
          }}
          onAnimationEnd={() =>
            setFlights((flying) => flying.filter((flight) => flight.id !== id))
          }
        />
      ))}
      <Total>
        <strong key={total}>{total}</strong> {text.collecting.inBowl(total)}
      </Total>
    </Scene>
  );
}
