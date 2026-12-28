import { useState } from "react";
import styled, { keyframes } from "styled-components";

import type { Snapshot } from "./participants.ts";
import type { ReactNode } from "react";

import { Button, Card, Title } from "../../components/ui.tsx";
import { text } from "../../text.ts";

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

const Confetti = styled.div`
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

const Replay = styled.div`
  margin: 0.6rem auto 0;
  text-align: center;
  display: flex;
  justify-content: center;
  gap: 0.75rem;
  flex-wrap: wrap;
  align-items: center;
`;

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

function Bowl({ names }: { names: string[] }) {
  const [start, setStart] = useState(0);
  const end = Math.min(start + pageSize, names.length);
  return (
    <Card style={{ margin: "1rem 0" }}>
      <h2>
        {text.result.names} · {names.length}
      </h2>
      <Names>
        {names.slice(start, end).map((name) => (
          <li key={name}>{name}</li>
        ))}
      </Names>
      {names.length > pageSize && (
        <Pagination>
          <Button
            aria-label={text.result.previousPage}
            disabled={start === 0}
            onClick={() => setStart(start - pageSize)}
          >
            <Arrow path="M9 3 3 9l6 6" />
          </Button>
          <strong aria-live="polite">
            {text.result.range(start + 1, end, names.length)}
          </strong>
          <Button
            aria-label={text.result.nextPage}
            disabled={end === names.length}
            onClick={() => setStart(end)}
          >
            <Arrow path="m3 3 6 6-6 6" />
          </Button>
        </Pagination>
      )}
    </Card>
  );
}

export function FinalResult({
  snapshot,
  children,
}: {
  snapshot: Snapshot;
  children?: ReactNode;
}) {
  const { ranks, names } = snapshot.view;
  const winners = (ranks ?? []).flatMap((rank, team) =>
    rank === 1 ? [text.teamNames[team]!] : []
  );
  return (
    <>
      <Confetti aria-hidden="true">
        {Array.from({ length: 24 }, (_, i) => (
          <i
            key={i}
            style={{
              left: `${i % 2 ? 99 - i * 0.75 : i * 0.75}%`,
              animationDelay: `${((i * 37) % 113) / 100}s`,
            }}
          />
        ))}
      </Confetti>
      <Banner>
        {winners.length === 1 ? text.result.wins(winners[0]!) : text.result.tie}
      </Banner>
      {children && <Replay>{children}</Replay>}
      <TeamBoard snapshot={snapshot} />
      {names && <Bowl names={names} />}
    </>
  );
}
