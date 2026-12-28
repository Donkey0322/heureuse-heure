import { useState } from "react";
import styled, { keyframes } from "styled-components";

import type { Snapshot } from "./participants.ts";

import { Button, Card, Title } from "@/app/components/ui.tsx";
import { text } from "@/app/text.ts";

import { winnersOf } from "./participants.ts";
import { TeamBoard } from "./TeamBoard.tsx";

const pop = keyframes`
  0% { transform: translateY(-30%) scale(.4) rotate(-8deg); }
  60% { transform: scale(1.08) rotate(3deg); }
  100% { transform: scale(1); }
`;

const Banner = styled(Title)`
  animation: ${pop} 0.55s ease-out;
  &::before,
  &::after {
    content: "✦";
    color: #ffbb18;
    margin: 0 0.2em;
  }
`;

const fall = keyframes`
  from { transform: translateY(-10vh) rotate(0deg); }
  to { transform: translateY(110vh) rotate(720deg); }
`;

const Falling = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  overflow: hidden;
  i {
    position: absolute;
    width: 0.45rem;
    height: 0.9rem;
    border-radius: 0.15rem;
    background: var(--berry);
    animation: ${fall} 2.1s ease-in both;
  }
  i:nth-child(3n) {
    background: var(--mint);
  }
  i:nth-child(3n + 1) {
    background: var(--lilac);
  }
  i:nth-child(4n) {
    background: var(--lemon);
  }
  @media (prefers-reduced-motion: reduce) {
    display: none;
  }
`;

/** Falls once. The more pieces, the longer it takes. */
export const Confetti = ({ pieces = 24 }: { pieces?: number }) => (
  <Falling aria-hidden="true">
    {Array.from({ length: pieces }, (_, i) => (
      <i
        key={i}
        style={{
          left: `${i % 2 ? 99 - i * 0.75 : i * 0.75}%`,
          animationDelay: `${(((i * 37) % 113) / 100) * (pieces / 24)}s`,
        }}
      />
    ))}
  </Falling>
);

const Names = styled.ul`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.5rem;
  padding: 0;
  margin: 0;
  list-style: none;
  @media (max-width: 48em) {
    grid-template-columns: 1fr 1fr;
  }

  li {
    padding: 0.25rem 0.5rem;
    text-align: center;
    border-radius: 1rem;
    background: var(--lilac);
    overflow-wrap: anywhere;
  }
`;

const Pagination = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  margin-top: 0.8rem;
  gap: 1rem;
  button {
    padding: 0 1.1rem;
  }
  svg {
    display: block;
    height: 1.1rem;
  }
`;

const pageSize = 12;

/** Drawn, because the arrows in a font do not sit in the middle of a line. */
const Arrow = ({ path }: { path: string }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 12 18"
    fill="none"
    stroke="currentColor"
    strokeWidth="4"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d={path} />
  </svg>
);

type PagerProps = {
  start: number;
  size: number;
  total: number;
  onChange: (start: number) => void;
};

/** Turns the pages of a long list. */
export function Pager({ start, size, total, onChange }: PagerProps) {
  const end = Math.min(start + size, total);
  return (
    <Pagination>
      <Button
        aria-label={text.result.previousPage}
        disabled={start === 0}
        onClick={() => onChange(start - size)}
      >
        <Arrow path="M9 3 3 9l6 6" />
      </Button>
      <strong aria-live="polite">
        {text.result.range(start + 1, end, total)}
      </strong>
      <Button
        aria-label={text.result.nextPage}
        disabled={end === total}
        onClick={() => onChange(end)}
      >
        <Arrow path="m3 3 6 6-6 6" />
      </Button>
    </Pagination>
  );
}

function Bowl({ names }: { names: string[] }) {
  const [start, setStart] = useState(0);
  return (
    <Card style={{ margin: "1rem 0" }}>
      <h2>
        {text.result.names} · {names.length}
      </h2>
      <Names>
        {names.slice(start, start + pageSize).map((name) => (
          <li key={name}>{name}</li>
        ))}
      </Names>
      {names.length > pageSize && (
        <Pager
          start={start}
          size={pageSize}
          total={names.length}
          onChange={setStart}
        />
      )}
    </Card>
  );
}

/** The end of a match on a phone. */
export function FinalResult({ snapshot }: { snapshot: Snapshot }) {
  const { names } = snapshot.view;
  const winners = winnersOf(snapshot);
  return (
    <>
      <Confetti />
      <Banner>
        {winners.length === 1
          ? text.result.wins(text.teamNames[winners[0]!]!)
          : text.result.tie}
      </Banner>
      <TeamBoard snapshot={snapshot} />
      {names && <Bowl names={names} />}
    </>
  );
}
