import { useState } from "react";
import styled from "styled-components";

import type { Send } from "@/app/lib/useAction.ts";
import type { View } from "@/modules/games/fishbowl/view.ts";
import type { Rejected } from "@/types/protocol.ts";

import { RejectionNotice } from "@/app/components/ErrorNotice.tsx";
import { Popup } from "@/app/components/Popup.tsx";
import { Answers, Names, Question } from "@/app/components/Question.tsx";
import { Button, PlainButton } from "@/app/components/ui.tsx";
import { useAction } from "@/app/lib/useAction.ts";
import { text } from "@/app/text.ts";

import { Sticker } from "./Sticker.tsx";
import { TeamIcon } from "./TeamIcon.tsx";
import { teamFills, teamTints } from "./teams.ts";

const Name = styled(PlainButton)`
  display: flex;
  align-items: center;
  gap: 0.45em;
  min-height: 44px;
  padding: 0.3em 0.8em 0.35em;
  border-radius: 0.6em;
  font-size: 1em;
  font-weight: 700;
  svg {
    flex: none;
    width: 0.9em;
    fill: none;
    stroke: currentColor;
    stroke-width: 4;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  &&[aria-pressed="false"] {
    border-color: #a08d98;
    border-style: dashed;
    background: #f3ece8;
    box-shadow: none;
    color: #76596e;
    text-decoration: line-through 0.1em;
  }
`;

const Points = styled(Sticker)`
  top: -3rem;
  left: -0.5rem;
  rotate: -8deg;
  strong {
    font-size: 1.9rem;
  }
  small {
    font-size: 0.85rem;
  }
  @media (min-width: 60rem) and (min-height: 35rem) {
    top: -3.2rem;
    left: -3rem;
    width: 7.4rem;
    strong {
      font-size: 2.8rem;
    }
    small {
      font-size: 1.15rem;
    }
  }
`;

type Props = {
  turnId: string;
  /** Whose points these are. */
  team: number;
  guesses: NonNullable<View["guesses"]>;
  /** Taking back a guess then makes the game go on. */
  finished: boolean;
  send: Send;
};

function Guess({
  turnId,
  team,
  guess,
  send,
}: Pick<Props, "turnId" | "team" | "send"> & {
  guess: Props["guesses"][number];
}) {
  const { busy, run } = useAction(send);
  return (
    <li>
      <Name
        style={guess.counted ? { background: teamTints[team] } : undefined}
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
        {guess.counted && (
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M4 13l5.5 5.5L20 6" />
          </svg>
        )}
        {guess.text}
      </Name>
    </li>
  );
}

/**
 * Lets the host decide which guesses of the latest turn count. In a dialog,
 * because the others can see this screen and a name may still be in play.
 */
export function FixScore({ turnId, team, guesses, finished, send }: Props) {
  const [rejection, setRejection] = useState<Rejected | null>(null);
  const points = guesses.filter(({ counted }) => counted).length;
  // Told below the names, as a notice among them would push them around.
  const recount: Send = async (command) => {
    setRejection(null);
    const result = await send(command);
    if (result?.status === "rejected") setRejection(result);
    return result;
  };
  return (
    <Popup
      label={text.result.fix}
      title={text.result.fixTitle}
      width={54}
      color={teamFills[team]!}
      icon={<TeamIcon team={team} />}
      sticker={
        <Points key={points}>
          <strong>{points}</strong> <small>{text.result.points(points)}</small>
        </Points>
      }
    >
      <Question>
        <p>
          {finished
            ? text.result.fixFinalHint
            : points < guesses.length
              ? text.result.fixedHint
              : text.result.fixHint}
        </p>
        <Names $count={guesses.length}>
          {guesses.map((guess) => (
            <Guess
              key={guess.id}
              turnId={turnId}
              team={team}
              guess={guess}
              send={recount}
            />
          ))}
        </Names>
        <Answers as="form" method="dialog">
          <Button type="submit">{text.result.fixDone}</Button>
        </Answers>
      </Question>
      <RejectionNotice rejection={rejection} />
    </Popup>
  );
}
