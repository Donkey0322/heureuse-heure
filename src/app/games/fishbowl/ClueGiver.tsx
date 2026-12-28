import { useLayoutEffect, useRef } from "react";
import styled from "styled-components";
import type { TurnView, View } from "../../../modules/games/fishbowl/view.ts";
import { KeepAwake } from "../../components/KeepAwake.tsx";
import {
  Button,
  Card,
  PlainButton,
  RejectionNotice,
} from "../../components/ui.tsx";
import { type Send, useAction } from "../../lib/useAction.ts";
import { text } from "../../text.ts";
import { Clock } from "./Stage.tsx";
import { useSecondsLeft } from "./useSecondsLeft.ts";

/** The screens of the one player who gives the clues. */

const Center = styled(Card)`
  margin-top: 1rem;
  text-align: center;
`;

const PlayCard = styled(Center)`
  display: grid;
  grid-template-rows: auto minmax(9rem, 1fr) auto auto;
  height: max(29rem, calc(100svh - 13.6rem));
  padding: clamp(.5rem, 1.3svh, 1rem) 1rem .5rem;
  > div:nth-child(3) {
    min-height: 10.5rem;
    align-content: start;
    button + button { font-size: 1rem; }
  }
  > p:last-child { margin: .35rem 0; }
`;

const Secret = styled.p`
  display: block;
  align-content: safe center;
  min-height: 0;
  margin: .7rem 0;
  /* Not padding: a word that runs into padding does not count as too wide. */
  border: .6rem solid transparent;
  background: #fff8df;
  border-radius: 1rem;
  font-size: 3.75rem;
  text-wrap: balance;
  font-weight: 700;
  line-height: 1.2;
  overflow-wrap: anywhere;
`;

const LARGEST = 68;
const SMALLEST_WHOLE_WORDS = 24;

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
      card.style.overflowWrap = "normal";
      let low = SMALLEST_WHOLE_WORDS;
      if (!fits(low)) {
        card.style.overflowWrap = "anywhere";
        low = 12;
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
  return <Secret ref={ref} aria-label={text.play.secret}>{name}</Secret>;
}

const Actions = styled.div`
  display: grid;
  gap: 0.75rem;
`;

const LargeButton = styled(Button)`
  width: 100%;
  background: var(--mint);
  min-height: 5rem;
  font-size: 1.5rem;
`;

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
      <LargeButton disabled={busy || done} onClick={() => act("guess")}>
        {text.play.guessed}
      </LargeButton>
      {canSkip && (
        <PlainButton disabled={busy || done} onClick={() => act("skip")}>
          {text.play.skip}
        </PlainButton>
      )}
      {other && (
        <PlainButton disabled={busy || done} onClick={() => act("switch")}>
          {text.play.goBack(other.text)}
        </PlainButton>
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
  return (
    <PlayCard aria-label={text.play.yourTurn}>
      <KeepAwake />
      <Clock seconds={seconds} small />
      {prompt ? (
        <>
          <NameCard name={prompt.text} />
          <PromptActions
            key={prompt.id}
            turnId={turn.id}
            prompt={prompt}
            secret={secret}
            send={send}
          />
        </>
      ) : (
        <Secret>{text.play.timeUp}</Secret>
      )}
      <p>{text.play.soFar(turn.points)}</p>
    </PlayCard>
  );
}

function Recount({
  turnId,
  guess,
  send,
}: {
  turnId: string;
  guess: Prompt & { counted: boolean };
  send: Send;
}) {
  const { busy, rejection, run } = useAction(send);
  return (
    <>
      <PlainButton
        aria-pressed={guess.counted}
        aria-label={text.result.counts(guess.text)}
        disabled={busy}
        onClick={() =>
          void run({
            type: "fishbowl.recount",
            turnId,
            promptId: guess.id,
            counted: !guess.counted,
          })
        }
      >
        {guess.counted ? "✓ " : "✗ "}
        <span
          style={guess.counted ? undefined : { textDecoration: "line-through" }}
        >
          {guess.text}
        </span>
      </PlainButton>
      <RejectionNotice rejection={rejection} />
    </>
  );
}

/** Lets the clue giver take back a mistaken tap after their turn. */
export function CorrectTurn({
  turn,
  secret,
  send,
}: Omit<GiveCluesProps, "serverNow">) {
  if (secret.guesses.length === 0) return null;
  return (
    <Card style={{ marginTop: "1rem" }}>
      <details>
        <summary>{text.result.correct}</summary>
        <p>{text.result.correctHint}</p>
        <Actions>
          {secret.guesses.map((guess) => (
            <Recount key={guess.id} turnId={turn.id} guess={guess} send={send} />
          ))}
        </Actions>
      </details>
    </Card>
  );
}
