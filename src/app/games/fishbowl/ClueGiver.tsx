import { useLayoutEffect, useRef, useState } from "react";
import styled, { keyframes } from "styled-components";

import type { Send } from "@/app/lib/useAction.ts";
import type { TurnView, View } from "@/modules/games/fishbowl/view.ts";

import { KeepAwake } from "@/app/components/KeepAwake.tsx";
import {
  Button,
  Card,
  PlainButton,
  RejectionNotice,
} from "@/app/components/ui.tsx";
import { useAction } from "@/app/lib/useAction.ts";
import { text } from "@/app/text.ts";

import { bounce } from "./bounce.ts";
import { useSecondsLeft } from "./useSecondsLeft.ts";

/** The screens of the one player who gives the clues. */

const Center = styled(Card)`
  margin-top: 1rem;
  text-align: center;
`;

const sideways = "(orientation: landscape) and (max-height: 34rem)";

/** Fills the screen exactly, so that no button is ever out of reach. */
const Play = styled.section`
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  gap: 0.75rem;
  max-width: 30rem;
  /* What the padding of the page leaves. */
  height: calc(100svh - clamp(1rem, 3vh, 3rem) - 1.5rem);
  min-height: 24rem;
  margin: 0 auto;
  @media ${sideways} {
    grid-template: auto minmax(0, 1fr) / minmax(0, 1fr) 14.5rem;
    gap: 0.6rem 1.75rem;
    max-width: 56rem;
    min-height: 15rem;
  }
`;

const Top = styled.header`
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
    white-space: nowrap;
  }
  && p {
    margin: 0;
    font-size: 1.05rem;
    font-weight: 600;
    line-height: 1.25;
  }
  /* The name needs the height more. The rule was there before the start. */
  @media (max-height: 37rem) {
    && p {
      display: none;
    }
  }
  @media ${sideways} {
    grid-column: 1 / -1;
    grid-template-columns: auto 1fr;
    align-items: center;
    gap: 1rem;
    padding: 0;
  }
`;

const Time = styled.div<{ $urgent: boolean }>`
  --water: ${({ $urgent }) => ($urgent ? "var(--berry)" : "#8fd4ff")};
  display: flex;
  align-items: center;
  gap: 0.8rem;
  strong {
    min-width: 1.25em;
    font-size: 3.6rem;
    font-variant-numeric: tabular-nums;
    line-height: 1;
    color: ${({ $urgent }) => ($urgent ? "#ff689f" : "inherit")};
    -webkit-text-stroke: ${({ $urgent }) => ($urgent ? "0.11em" : "0")}
      var(--ink);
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
      font-size: 3.2rem;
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
function Countdown({ turn, seconds }: CountdownProps) {
  const total = (turn.deadlineAt - turn.openedAt) / 1000;
  // Where the fish will be a second from now, because it takes that long.
  const way = Math.min(1, Math.max(0, (total - seconds + 1) / total));
  return (
    <Time $urgent={seconds <= 10} data-last={seconds <= 5}>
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

const Desk = styled.div`
  position: relative;
  margin: 0.8rem 0.4rem 0.6rem;
`;

/** More paper below the one in play. */
const Pile = styled.div`
  &::before,
  &::after {
    content: "";
    position: absolute;
    inset: 0;
    border: var(--edge);
    border-radius: 1.5rem;
    background: #ffc4da;
    rotate: 3deg;
  }
  &::after {
    background: #c3f5e3;
    rotate: -4deg;
  }
  @media ${sideways} {
    &::before {
      rotate: 1.6deg;
    }
    &::after {
      rotate: -2.2deg;
    }
  }
`;

/** Small enough for the next name to be readable from the first moment. */
const draw = keyframes`
  from { transform: translateY(0.6rem) scale(0.95) rotate(3deg); }
  60% { transform: scale(1.02) rotate(-0.6deg); }
`;

const Slip = styled.div`
  position: absolute;
  inset: 0;
  /* Stays clear of the count, which hangs over a corner. */
  padding: 3.1rem 0.3rem 0.4rem;
  border: var(--edge);
  border-radius: 1.5rem;
  background: #fffdf6;
  box-shadow: 0 0.35rem var(--ink);
  rotate: -1.2deg;
  animation: ${draw} 0.24s ease-out;
  @media ${sideways} {
    padding: 0.6rem 2.8rem 0.4rem;
  }
`;

const flyAway = keyframes`
  from { opacity: 1; transform: none; }
  45% { opacity: 1; transform: translateY(-55%) rotate(-12deg) scale(0.6); }
  to { opacity: 0; transform: translateY(-120%) rotate(-24deg) scale(0.4); }
`;

const Guessed = styled.div`
  position: absolute;
  z-index: 2;
  inset: -1rem 22% auto 6%;
  display: grid;
  place-items: center;
  height: 4.2rem;
  padding: 0 1rem;
  border: var(--edge);
  border-radius: 1.25rem;
  background: var(--mint);
  font-size: 1.5rem;
  font-weight: 700;
  line-height: 1.1;
  text-align: center;
  overflow: hidden;
  pointer-events: none;
  opacity: 0;
  animation: ${flyAway} 0.55s ease-in;
`;

const Count = styled.p`
  position: absolute;
  z-index: 1;
  top: -2.1rem;
  right: -0.8rem;
  display: grid;
  place-content: center;
  width: 5.4rem;
  aspect-ratio: 1;
  margin: 0;
  rotate: 8deg;
  text-align: center;
  line-height: 0.95;
  animation: ${bounce} 0.4s ease-out;
  strong {
    font-size: 2.1rem;
  }
  small {
    font-size: 0.8rem;
    font-weight: 700;
  }
  svg {
    position: absolute;
    inset: 0;
    z-index: -1;
  }
  @media ${sideways} {
    top: -1.4rem;
    right: -1.4rem;
    width: 5.4rem;
  }
`;

const burst = Array.from({ length: 36 }, (_, index) => {
  const angle = (index * Math.PI) / 18;
  const reach = index % 2 ? 50 : 60;
  return `${reach * Math.cos(angle)},${reach * Math.sin(angle)}`;
}).join(" ");

const Secret = styled.p`
  display: block;
  height: 100%;
  align-content: safe center;
  text-align: center;
  && {
    margin: 0;
  }
  /* Not padding: a word that runs into padding does not count as too wide. */
  border: 0.6rem solid transparent;
  font-size: 3.75rem;
  text-wrap: balance;
  font-weight: 700;
  line-height: 1.15;
  overflow-wrap: anywhere;
`;

const LARGEST = 100;
/** From largest to smallest: a name in Chinese may break anywhere by itself. */
const attempts = [
  { smallest: 44, wordBreak: "keep-all", overflowWrap: "normal" },
  { smallest: 24, wordBreak: "normal", overflowWrap: "normal" },
  { smallest: 12, wordBreak: "normal", overflowWrap: "anywhere" },
];

// Measure rendered lines so Chinese names and wide Latin letters both fit.
function NameCard({ name }: { name: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const card = ref.current!;
    const fits = (size: number) => {
      card.style.fontSize = `${size}px`;
      return (
        card.scrollHeight <= card.clientHeight &&
        card.scrollWidth <= card.clientWidth
      );
    };
    const fit = () => {
      // Shrink before splitting a word: "Voldemor-t" is hard to read at a glance.
      let low = LARGEST;
      for (const { smallest, wordBreak, overflowWrap } of attempts) {
        Object.assign(card.style, { wordBreak, overflowWrap });
        low = smallest;
        if (fits(low)) break;
      }
      let high = LARGEST;
      while (low < high) {
        const size = Math.ceil((low + high) / 2);
        if (fits(size)) low = size;
        else high = size - 1;
      }
      card.style.fontSize = `${low}px`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(card);
    document.fonts.addEventListener("loadingdone", fit);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", fit);
    };
  }, [name]);
  return (
    <Secret ref={ref} aria-label={text.play.secret}>
      {name}
    </Secret>
  );
}

/** Keeps the place of the second button, so that the first never moves. */
const Actions = styled.div`
  display: grid;
  grid-template-rows: auto 3.4rem;
  gap: 0.75rem;
  @media ${sideways} {
    grid-template-rows: minmax(0, 1fr) 3.4rem;
    margin: 0.6rem 0;
  }
`;

const LargeButton = styled(Button)`
  width: 100%;
  background: var(--mint);
  min-height: 5rem;
  font-size: 1.5rem;
`;

const GuessedButton = styled(LargeButton)`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.8rem;
  min-height: 5.8rem;
  border-radius: 1.6rem;
  font-size: 2rem;
  svg {
    flex: none;
    width: 2.6rem;
  }
  @media ${sideways} {
    flex-direction: column;
    gap: 0;
    min-height: 0;
    font-size: 1.8rem;
    svg {
      width: 3.4rem;
    }
  }
`;

const SecondButton = styled(PlainButton)`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  border-radius: 1.2rem;
  font-size: 1.15rem;
  svg {
    flex: none;
    width: 1.5rem;
  }
  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

const Icon = ({ path, width = 2.8 }: { path: string; width?: number }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={width}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d={path} />
  </svg>
);

export function StartTurn({ version, send }: { version: number; send: Send }) {
  const { busy, done, rejection, run } = useAction(send);
  return (
    <Center>
      <h2>{text.play.yourTurn}</h2>
      <p>{text.play.howToStart}</p>
      <LargeButton
        disabled={busy || done}
        onClick={() =>
          void run({ type: "fishbowl.start", expectedVersion: version })
        }
      >
        {text.play.start}
      </LargeButton>
      <RejectionNotice rejection={rejection} />
    </Center>
  );
}

type Prompt = { id: string; text: string };

/** Mount again for each name, so that one tap never counts for two. */
function PromptActions({
  turnId,
  prompt,
  secret: { canSkip, other },
  send,
}: {
  turnId: string;
  prompt: Prompt;
  secret: NonNullable<View["secret"]>;
  send: Send;
}) {
  const { busy, done, rejection, run } = useAction(send);
  const act = (type: "guess" | "skip" | "switch") =>
    void run({ type: `fishbowl.${type}`, turnId, promptId: prompt.id });
  return (
    <Actions>
      <GuessedButton disabled={busy || done} onClick={() => act("guess")}>
        <Icon path="M4 13l5.5 5.5L20 6" width={4} />
        {text.play.guessed}
      </GuessedButton>
      {canSkip && (
        <SecondButton disabled={busy || done} onClick={() => act("skip")}>
          <Icon path="M4 16C6 8 15 6 19 13M20 6v8h-8" />
          <span>{text.play.skip}</span>
        </SecondButton>
      )}
      {other && (
        <SecondButton disabled={busy || done} onClick={() => act("switch")}>
          <Icon path="M20 16C18 8 9 6 5 13M4 6v8h8" />
          <span>{text.play.goBack(other.text)}</span>
        </SecondButton>
      )}
      <RejectionNotice rejection={rejection} />
    </Actions>
  );
}

type GiveCluesProps = {
  turn: TurnView;
  secret: NonNullable<View["secret"]>;
  send: Send;
  serverNow: () => number;
};

export function GiveClues({ turn, secret, send, serverNow }: GiveCluesProps) {
  const seconds = useSecondsLeft(turn, serverNow);
  // The name disappears on time even if the server cannot be reached.
  const prompt = seconds > 0 ? secret.prompt : null;
  const [seen, setSeen] = useState({
    prompt: secret.prompt,
    points: turn.points,
  });
  const [guessed, setGuessed] = useState<Prompt | null>(null);
  if (seen.prompt.id !== secret.prompt.id || seen.points !== turn.points) {
    setSeen({ prompt: secret.prompt, points: turn.points });
    setGuessed(turn.points > seen.points ? seen.prompt : null);
  }
  const { name, rule } = text.rounds[turn.round]!;

  return (
    <Play aria-label={text.play.yourTurn}>
      <KeepAwake />
      <Top>
        <h1>{name}</h1>
        <p>{rule}</p>
        <Countdown turn={turn} seconds={seconds} />
      </Top>
      <Desk>
        <Pile />
        <Slip key={prompt?.id}>
          {prompt ? (
            <NameCard name={prompt.text} />
          ) : (
            <Secret>{text.play.timeUp}</Secret>
          )}
        </Slip>
        {prompt && guessed && (
          <Guessed
            key={guessed.id}
            aria-hidden="true"
            onAnimationEnd={() => setGuessed(null)}
          >
            {guessed.text}
          </Guessed>
        )}
        <Count key={turn.points}>
          <svg aria-hidden="true" viewBox="-64 -64 128 128">
            <polygon
              points={burst}
              fill="var(--lemon)"
              stroke="currentColor"
              strokeWidth={5}
              strokeLinejoin="round"
            />
          </svg>
          <strong>{turn.points}</strong> <small>{text.play.soFar}</small>
        </Count>
      </Desk>
      {prompt && (
        <PromptActions
          key={prompt.id}
          turnId={turn.id}
          prompt={prompt}
          secret={secret}
          send={send}
        />
      )}
    </Play>
  );
}
