import { useLayoutEffect, useRef, useState } from "react";
import styled, { keyframes } from "styled-components";

import type { Send } from "@/app/lib/useAction.ts";
import type { TurnView, View } from "@/modules/games/fishbowl/view.ts";

import { RejectionNotice } from "@/app/components/ErrorNotice.tsx";
import { KeepAwake } from "@/app/components/KeepAwake.tsx";
import { Button, PlainButton } from "@/app/components/ui.tsx";
import { useAction } from "@/app/lib/useAction.ts";
import { useLate } from "@/app/lib/useLate.ts";
import { text } from "@/app/text.ts";

import { Countdown, sideways, Top } from "./PhoneTurn.tsx";
import { Sticker } from "./Sticker.tsx";
import { useSecondsLeft } from "./useSecondsLeft.ts";

/** What the one player who gives the clues needs. */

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
  /* Safari may keep taps near the lower edge of the screen for its own bar.
     Where the height is scarce, the name needs it more. */
  padding-bottom: clamp(0rem, 100svh - 27rem, 2.25rem);
  /* Quick taps must not zoom, which could also push a button off the screen. */
  touch-action: manipulation;
  @media ${sideways} {
    grid-template: auto minmax(0, 1fr) / minmax(0, 1fr) 14.5rem;
    gap: 0.6rem 1.75rem;
    max-width: 56rem;
    min-height: 15rem;
    padding-bottom: clamp(0rem, 100svh - 18rem, 0.75rem);
  }
  /* A notice lies over the lower edge of the paper, and the name moves up. */
  &:has([role="alert"]) ${() => Slip} {
    padding-bottom: 3.4rem;
    @media ${sideways} {
      padding-bottom: 2.6rem;
    }
  }
`;

const GiverTop = styled(Top)`
  /* The name needs the height more. The rule was there before the start. */
  @media (max-height: 37rem) {
    && p {
      display: none;
    }
  }
`;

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

const Count = styled(Sticker)`
  top: -2.1rem;
  right: -0.8rem;
  strong {
    font-size: 2.1rem;
  }
  small {
    font-size: 0.8rem;
  }
  @media ${sideways} {
    top: -1.4rem;
    right: -1.4rem;
  }
`;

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
  position: relative;
  display: grid;
  grid-template-rows: auto 3.4rem;
  gap: 0.75rem;
  @media ${sideways} {
    grid-template-rows: minmax(0, 1fr) 3.4rem;
    margin: 0.6rem 0;
  }
`;

/** Moves no button while someone is about to tap it. */
const OverPaper = styled.div`
  position: absolute;
  bottom: calc(100% + 1.2rem);
  left: 0;
  right: 0;
  pointer-events: none;
  > * {
    margin-top: 0;
  }
  @media ${sideways} {
    right: calc(100% + 2.2rem);
    bottom: 0.4rem;
    left: auto;
    width: max-content;
    > * {
      max-width: none;
    }
  }
`;

const LargeButton = styled(Button)`
  width: 100%;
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
  background: var(--mint);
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

/** Says why there is no second button, and does not look like one. */
const LastName = styled.p`
  align-self: center;
  && {
    margin: 0;
  }
  font-size: 1.15rem;
  font-weight: 600;
  line-height: 1.2;
  text-align: center;
  text-wrap: balance;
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
    <>
      <LargeButton
        disabled={busy || done}
        onClick={() =>
          void run({ type: "fishbowl.start", expectedVersion: version })
        }
      >
        {text.play.start}
      </LargeButton>
      <RejectionNotice rejection={rejection} />
    </>
  );
}

type Prompt = { id: string; text: string };

/** How long a second tap on the same place may follow the first. */
const SECOND_TAP_MS = 1000;

/** Mount again for each name, so that one tap never counts for two. */
function PromptActions({
  turnId,
  prompt,
  swapped,
  secret: { canSkip, other },
  send,
}: {
  turnId: string;
  prompt: Prompt;
  /** A skip or a switch brought this name, not a guess. */
  swapped: boolean;
  secret: NonNullable<View["secret"]>;
  send: Send;
}) {
  const { busy, done, rejection, run } = useAction(send);
  // The way back appears where the last tap was. A second tap, made before the
  // answer to the first was seen, would undo it.
  const settled = useLate(SECOND_TAP_MS);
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
        <SecondButton
          disabled={busy || done || (swapped && !settled)}
          onClick={() => act("switch")}
        >
          <Icon path="M20 16C18 8 9 6 5 13M4 6v8h8" />
          <span>{text.play.goBack(other.text)}</span>
        </SecondButton>
      )}
      {!canSkip && !other && <LastName>{text.play.lastName}</LastName>}
      <OverPaper>
        <RejectionNotice rejection={rejection} />
      </OverPaper>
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
  const [swapped, setSwapped] = useState(false);
  if (seen.prompt.id !== secret.prompt.id || seen.points !== turn.points) {
    setSeen({ prompt: secret.prompt, points: turn.points });
    setGuessed(turn.points > seen.points ? seen.prompt : null);
    setSwapped(turn.points === seen.points);
  }
  const { name, rule } = text.rounds[turn.round]!;

  return (
    <Play aria-label={text.play.yourTurn}>
      <KeepAwake />
      <GiverTop>
        <h1>{name}</h1>
        <p>{rule}</p>
        <Countdown turn={turn} seconds={seconds} />
      </GiverTop>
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
          <strong>{turn.points}</strong> <small>{text.play.soFar}</small>
        </Count>
      </Desk>
      {prompt && (
        <PromptActions
          key={prompt.id}
          turnId={turn.id}
          prompt={prompt}
          swapped={swapped}
          secret={secret}
          send={send}
        />
      )}
    </Play>
  );
}
