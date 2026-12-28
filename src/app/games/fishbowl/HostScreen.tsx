import styled from "styled-components";

import { Card, Friends, Title } from "@/app/components/ui.tsx";

import { bounce } from "./bounce.ts";
import { Team } from "./TeamBoard.tsx";

/** Fills the screen, so that the host's tools stay at its lower edge. */
export const Screen = styled.div`
  display: flex;
  flex-direction: column;
  @media (min-width: 75rem) {
    min-height: calc(100svh - clamp(1rem, 3vh, 3rem) - 1.5rem);
  }
`;

/** What only the host needs, out of the way of what everyone looks at. */
export const Tools = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.5rem 0.8rem;
  margin-top: auto;
  padding-top: 1.2rem;
  text-align: center;
  > span {
    color: #76596e;
    font-size: 1rem;
    font-weight: 600;
  }
`;

export const Heading = styled(Title)`
  font-size: clamp(2.2rem, 8vw, 4.4rem);
  line-height: 1.1;
  animation: ${bounce} 0.5s ease-out;
`;

/** The tools, with the step that goes on at the right. */
export const StepTools = styled(Tools)`
  @media (min-width: 60rem) {
    justify-content: flex-start;
    > div {
      margin-left: auto;
    }
  }
`;

/** The ways out of a question, side by side. */
export const Answers = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.9rem;
  margin-top: 1.5rem;
  button {
    width: auto;
    min-height: 3rem;
    padding-inline: 1.4rem;
    font-weight: 700;
  }
`;

/** A team as a tall card, with its members in columns. */
export const Squad = styled(Team)<{ $columns: number }>`
  position: relative;
  overflow: hidden;
  border-radius: 1.8rem;
  h2 {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.35em;
    border-radius: 0;
    font-size: clamp(1.1rem, 9cqw, 1.75rem);
  }
  ul {
    position: relative;
    z-index: 1;
    display: grid;
    gap: 0.65rem;
    margin: 0;
    padding: 0.5rem 0.2rem 0.3rem;
    @media (min-width: 60rem) {
      grid-template-columns: repeat(
        ${({ $columns }) => $columns},
        minmax(0, 1fr)
      );
    }
  }
`;

/** The friends look over the card from behind. */
export const Peeking = styled(Friends)`
  --friend-size: 8.8rem;
  &::before,
  &::after {
    z-index: -1;
    bottom: auto;
    top: -6.4rem;
  }
  &::before {
    right: auto;
    left: 3%;
    rotate: -5deg;
  }
  &::after {
    left: auto;
    right: 3%;
    rotate: 5deg;
  }
  @media (max-width: 56rem) {
    &::before,
    &::after {
      display: none;
    }
  }
`;

/** In the middle, between the points of both teams. */
export const MainCard = styled(Card)`
  container-type: inline-size;
  padding: 0 0 1.1rem;
  border-radius: 1.8rem;
  text-align: center;
  h2 {
    margin: 0;
    padding: 0.5rem 1rem;
    border-bottom: var(--edge);
    border-radius: calc(1.8rem - var(--edge-width))
      calc(1.8rem - var(--edge-width)) 0 0;
    font-size: clamp(1.3rem, 5cqw, 1.8rem);
  }
  p {
    margin: 0;
    font-size: clamp(1.1rem, 4cqw, 1.45rem);
    font-weight: 600;
  }
`;
