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

const Secret = styled.p`
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 8rem;
  margin: 0;
  font-size: 2.5rem;
  font-weight: 700;
  line-height: 1.2;
  overflow-wrap: anywhere;
`;

const Actions = styled.div`
  display: grid;
  gap: 0.75rem;
`;

const LargeButton = styled(Button)`
  width: 100%;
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
    <Center aria-label={text.play.yourTurn}>
      <KeepAwake />
      <Clock seconds={seconds} small />
      {prompt ? (
        <>
          <Secret aria-label={text.play.secret}>{prompt.text}</Secret>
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
    </Center>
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
      <h2>{text.result.correct}</h2>
      <p>{text.result.correctHint}</p>
      <Actions>
        {secret.guesses.map((guess) => (
          <Recount key={guess.id} turnId={turn.id} guess={guess} send={send} />
        ))}
      </Actions>
    </Card>
  );
}
