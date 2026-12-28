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
  > * {
    width: 100%;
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
