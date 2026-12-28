import styled from "styled-components";

import type { TurnView } from "@/modules/games/fishbowl/view.ts";

import { text } from "@/app/text.ts";

import { bounce } from "./bounce.ts";
import { LAST_SECONDS, urgentColor, wayOf } from "./useSecondsLeft.ts";

/** What every phone shows while a match is being played. */

/** A phone on its side, which has little height. */
export const sideways = "(orientation: landscape) and (max-height: 34rem)";

export const Top = styled.header`
  display: grid;
  gap: 0.5rem;
  /* Below the message about a lost connection. */
  padding-top: clamp(0rem, 1.4svh, 0.8rem);
  text-align: center;
  h1 {
    width: fit-content;
    margin: 0 auto;
    padding: 0.1rem 1.1rem;
    border: var(--edge);
    border-radius: 2rem;
    background: var(--lemon);
    font-size: 1.2rem;
    /* Clear of the way home. */
    max-width: calc(100% - 6.4rem);
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* The page balances every other title over its lines. */
  && h1 {
    text-wrap: nowrap;
  }
  && p {
    margin: 0;
    font-size: 1.05rem;
    font-weight: 600;
    line-height: 1.25;
    text-wrap: balance;
  }
  @media ${sideways} {
    grid-column: 1 / -1;
    grid-template-columns: auto 1fr;
    align-items: center;
    gap: 1rem;
    padding: 0;
    h1 {
      max-width: 60vw;
    }
  }
`;

const Time = styled.div<{ $color?: string }>`
  --water: ${({ $color }) => ($color ? "var(--berry)" : "#8fd4ff")};
  display: flex;
  align-items: center;
  gap: 0.8rem;
  strong {
    min-width: 1.25em;
    font-size: var(--digits, 3.6rem);
    font-variant-numeric: tabular-nums;
    line-height: 1;
    color: ${({ $color }) => $color ?? "inherit"};
    -webkit-text-stroke: ${({ $color }) => ($color ? "0.11em" : "0")} var(--ink);
    paint-order: stroke fill;
  }
  span {
    display: block;
  }
  &[data-last="true"] span {
    animation: ${bounce} 0.44s ease-out;
  }
  @media ${sideways} {
    strong {
      font-size: var(--digits, 3.2rem);
    }
  }
`;

const Water = styled.div`
  flex: 1;
  height: 1.7rem;
  border: var(--edge);
  border-radius: 1rem;
  background: var(--water);
  transition: background 0.4s;
`;

/** The way the fish has come. It takes the fish along. */
const Swum = styled.div`
  position: relative;
  height: 100%;
  border-radius: 0.8rem 0 0 0.8rem;
  background: #f1e7d8;
  transition: width 1s linear;
  img {
    position: absolute;
    top: 50%;
    right: 0;
    height: 2.9rem;
    max-width: none;
    translate: 50% -50%;
  }
`;

type CountdownProps = { turn: TurnView; seconds: number };

/** The fish reaches the end as the time runs out. */
export function Countdown({ turn, seconds }: CountdownProps) {
  const way = wayOf(turn, seconds);
  return (
    <Time $color={urgentColor(seconds)} data-last={seconds <= LAST_SECONDS}>
      <Water aria-hidden="true">
        <Swum style={{ width: `calc(1.8rem + (100% - 3.4rem) * ${way})` }}>
          <img src="/swimming-fish.webp" alt="" />
        </Swum>
      </Water>
      <strong role="timer" aria-label={text.play.secondsLeft}>
        <span key={seconds}>{seconds}</span>
      </strong>
    </Time>
  );
}
