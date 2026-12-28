import styled from "styled-components";

import { sideways } from "./PhoneTurn.tsx";

/** What explains the game in pictures, wherever it is explained. */

/** A phone with little room beside the pictures. */
const narrow = `(max-width: 23rem), ${sideways}`;

export const Icon = styled.i`
  flex: none;
  display: grid;
  place-items: center;
  width: 3.4rem;
  aspect-ratio: 1;
  border: var(--edge);
  border-radius: 1rem;
  overflow: hidden;
  svg {
    width: 68%;
    fill: none;
    stroke: currentColor;
    stroke-width: 3;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  img {
    width: 135%;
    max-width: none;
  }
  @media (max-height: 42rem) {
    width: 2.8rem;
  }
  @media ${narrow} {
    width: 2.5rem;
    border-radius: 0.8rem;
  }
`;

export const Rounds = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  margin-top: 0.35rem;
  span {
    padding: 0 0.35rem;
    border: 2.5px solid;
    border-radius: 0.65rem;
    background: #fff3c4;
    font-size: 0.85rem;
    font-weight: 700;
    line-height: 1.35;
    white-space: nowrap;
  }
  @media ${narrow} {
    gap: 0.2rem;
    span {
      padding: 0 0.25rem;
      border-width: 2px;
      font-size: 0.75rem;
    }
  }
`;

export const Paper = () => (
  <svg aria-hidden="true" viewBox="0 0 40 40">
    <path d="M6 9h22v24H6z" fill="#fffdf6" transform="rotate(-6 17 21)" />
    <path d="M11 17h10M12 23h7" />
    <path d="m21 27 12-14 4 4-12 13-6 2z" fill="var(--berry)" />
  </svg>
);

export const Again = () => (
  <svg aria-hidden="true" viewBox="0 0 40 40" strokeWidth={4}>
    <path d="M8 18a12.5 12.5 0 0 1 22-6M32 22a12.5 12.5 0 0 1-22 6" />
    <path d="M31 5v8h-8M9 35v-8h8" />
  </svg>
);

/** No color of a team here, because these are for everyone. */

export const Clock = () => (
  <svg aria-hidden="true" viewBox="0 0 40 40">
    <circle cx="20" cy="22.5" r="13" fill="#fffdf6" />
    <path d="M20 15v8l5 3M16 4.5h8" />
  </svg>
);
