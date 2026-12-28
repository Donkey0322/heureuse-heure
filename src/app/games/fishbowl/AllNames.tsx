import { useState } from "react";
import styled from "styled-components";

import { Popup } from "@/app/components/Popup.tsx";
import { Button } from "@/app/components/ui.tsx";
import { text } from "@/app/text.ts";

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
function Pager({ start, size, total, onChange }: PagerProps) {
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

const Slips = styled.ul<{ $paged: boolean }>`
  display: flex;
  flex-wrap: wrap;
  align-content: center;
  justify-content: center;
  gap: 0.85rem 0.95rem;
  /* So that the buttons below stay in place from page to page. */
  min-height: ${({ $paged }) => ($paged ? "min(21rem, 52svh)" : "0")};
  margin: 1.4rem 0 0;
  padding: 0;
  list-style: none;
  li {
    max-width: 100%;
    padding: 0.4rem 1.05rem;
    border: var(--edge);
    border-radius: 0.6rem;
    box-shadow: 0 0.18rem var(--ink);
    font-size: 1.4rem;
    font-weight: 600;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  @media (max-width: 48rem) {
    gap: 0.7rem 0.6rem;
    margin-top: 1rem;
    li {
      padding: 0.3rem 0.75rem;
      font-size: 1.15rem;
    }
  }
`;

const Legend = styled.p`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  font-weight: 600;
  &::before {
    content: "";
    width: 1.3rem;
    height: 1rem;
    border: var(--edge);
    border-radius: 0.3rem;
    background: var(--lemon);
  }
`;

const papers = ["#fff1a8", "#e0ccff", "#fffdf6", "#ffc4da", "#c3f5e3"];
const turns = [-2, 1.5, -1, 2.2, -1.6, 0.8, 2];
const PAGE_SIZE = 20;

type Props = {
  names: string[];
  /** The names this player wrote, which nobody else gets to know. */
  own?: string[];
};

/** In a dialog, so that a long list does not push the winners away. */
export function AllNames({ names, own = [] }: Props) {
  const [start, setStart] = useState(0);
  const paged = names.length > PAGE_SIZE;
  const paperOf = (name: string, index: number) => {
    // Never the same color twice in a row.
    if (own.length === 0) return papers[(index * 2) % papers.length];
    return own.includes(name) ? "var(--lemon)" : "#fffdf6";
  };
  return (
    <Popup
      width={60}
      label={text.result.seeNames(names.length)}
      title={text.result.names}
    >
      {own.length > 0 && <Legend>{text.result.ownNames}</Legend>}
      <Slips $paged={paged}>
        {names.slice(start, start + PAGE_SIZE).map((name, index) => (
          <li
            key={name}
            style={{
              background: paperOf(name, index),
              rotate: `${turns[index % turns.length]}deg`,
            }}
          >
            {name}
          </li>
        ))}
      </Slips>
      {paged && (
        <Pager
          start={start}
          size={PAGE_SIZE}
          total={names.length}
          onChange={setStart}
        />
      )}
    </Popup>
  );
}
