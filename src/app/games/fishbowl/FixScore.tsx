import styled from "styled-components";

import type { View } from "../../../modules/games/fishbowl/view.ts";
import type { Send } from "../../lib/useAction.ts";

import { PlainButton, RejectionNotice } from "../../components/ui.tsx";
import { useAction } from "../../lib/useAction.ts";
import { text } from "../../text.ts";

export const Choices = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  justify-content: center;

  button {
    width: auto;
  }
`;

const Fold = styled.details`
  margin-top: 1.25rem;
  text-align: center;
`;

type Props = {
  turnId: string;
  guesses: NonNullable<View["guesses"]>;
  /** Taking back a guess then makes the game go on. */
  finished: boolean;
  send: Send;
};

function Guess({
  turnId,
  guess,
  send,
}: Pick<Props, "turnId" | "send"> & {
  guess: Props["guesses"][number];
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

/**
 * Lets the host decide which guesses of the latest turn count. Folded away,
 * because the others can see this screen and a name may still be in play.
 */
export function FixScore({ turnId, guesses, finished, send }: Props) {
  return (
    <Fold>
      <summary>{text.result.fix}</summary>
      <p>{finished ? text.result.fixFinalHint : text.result.fixHint}</p>
      <Choices>
        {guesses.map((guess) => (
          <Guess key={guess.id} turnId={turnId} guess={guess} send={send} />
        ))}
      </Choices>
    </Fold>
  );
}
