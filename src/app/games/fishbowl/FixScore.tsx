import styled from "styled-components";

import type { Send } from "@/app/lib/useAction.ts";
import type { View } from "@/modules/games/fishbowl/view.ts";

import { Popup } from "@/app/components/Popup.tsx";
import { Button, PlainButton, RejectionNotice } from "@/app/components/ui.tsx";
import { useAction } from "@/app/lib/useAction.ts";
import { text } from "@/app/text.ts";

export const Choices = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.7rem;
  justify-content: center;
  margin-top: 1.3rem;

  button {
    width: auto;
    padding-inline: 1.1rem;
    font-size: 1.2rem;
  }
`;

const Name = styled(PlainButton)`
  &[aria-pressed="true"] {
    background: var(--mint);
  }
  &[aria-pressed="false"] {
    background: #eee3ef;
    color: #76596e;
    text-decoration: line-through;
  }
`;

const Done = styled(Button)`
  margin-top: 1.5rem;
  min-width: 10rem;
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
      <Name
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
        {guess.counted ? "✓" : "✗"} {guess.text}
      </Name>
      <RejectionNotice rejection={rejection} />
    </>
  );
}

/**
 * Lets the host decide which guesses of the latest turn count. In a dialog,
 * because the others can see this screen and a name may still be in play.
 */
export function FixScore({ turnId, guesses, finished, send }: Props) {
  return (
    <Popup label={text.result.fix} title={text.result.fixTitle}>
      <p>{finished ? text.result.fixFinalHint : text.result.fixHint}</p>
      <Choices>
        {guesses.map((guess) => (
          <Guess key={guess.id} turnId={turnId} guess={guess} send={send} />
        ))}
      </Choices>
      <form method="dialog">
        <Done type="submit">{text.result.fixDone}</Done>
      </form>
    </Popup>
  );
}
