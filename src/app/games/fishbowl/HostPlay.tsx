import { useState } from "react";
import type { ErrorCode } from "../../../types/protocol.ts";
import {
  Button,
  ErrorNotice,
  PlainButton,
  RejectionNotice,
} from "../../components/ui.tsx";
import { errorCodeOf } from "../../lib/api.ts";
import { type Send, useAction } from "../../lib/useAction.ts";
import { text } from "../../text.ts";
import { FinalResult } from "./FinalResult.tsx";
import { Choices, FixScore } from "./FixScore.tsx";
import { nicknameOf, type Snapshot } from "./participants.ts";
import { RoundHeading, Stage } from "./Stage.tsx";
import { TeamBoard } from "./TeamBoard.tsx";

/** Folded away, because it is only needed when a clue giver is missing. */
function ReplaceClueGiver({
  snapshot,
  send,
}: {
  snapshot: Snapshot;
  send: Send;
}) {
  const { next, teams, version } = snapshot.view;
  const { busy, rejection, run } = useAction(send);
  if (!next) return null;
  return (
    <details>
      <summary>
        {text.play.replace(nicknameOf(snapshot, next.performerId))}
      </summary>
      <p>{text.play.replaceHint}</p>
      <Choices>
        {teams[next.team]!
          .filter((id) => id !== next.performerId)
          .map((id) => (
            <PlainButton
              key={id}
              disabled={busy}
              onClick={() =>
                void run({
                  type: "fishbowl.substitute",
                  expectedVersion: version,
                  performerId: id,
                })
              }
            >
              {nicknameOf(snapshot, id)}
            </PlainButton>
          ))}
      </Choices>
      <RejectionNotice rejection={rejection} />
    </details>
  );
}

function PlayAgain({ playAgain }: { playAgain: () => Promise<unknown> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      // The new match arrives with the next snapshot and replaces this screen.
      await playAgain();
    } catch (caught) {
      setError(errorCodeOf(caught));
      setBusy(false);
    }
  };

  return (
    <>
      <Button disabled={busy} onClick={() => void start()}>
        {busy ? text.result.starting : text.result.again}
      </Button>{" "}
      <small>{text.result.againHint}</small>
      {error && <ErrorNotice>{text.error(error)}</ErrorNotice>}
    </>
  );
}

type Props = {
  snapshot: Snapshot;
  send: Send;
  serverNow: () => number;
  playAgain: () => Promise<unknown>;
};

/** The scoreboard for the whole room. The game itself runs on the phones. */
export function HostPlay({ snapshot, send, serverNow, playAgain }: Props) {
  const { guesses, phase, turn, version } = snapshot.view;
  const fixScore = turn && guesses && guesses.length > 0 && (
    <FixScore
      key={turn.id}
      turnId={turn.id}
      guesses={guesses}
      finished={phase === "FINISHED"}
      send={send}
    />
  );
  if (phase === "FINISHED") {
    return (
      <>
        <FinalResult snapshot={snapshot}>
          <PlayAgain playAgain={playAgain} />
        </FinalResult>
        {fixScore}
      </>
    );
  }
  return (
    <>
      <RoundHeading snapshot={snapshot} />
      <TeamBoard snapshot={snapshot}>
        <Stage snapshot={snapshot} serverNow={serverNow}>
          <ReplaceClueGiver
            key={version}
            snapshot={snapshot}
            send={send}
          />
        </Stage>
      </TeamBoard>
      {fixScore}
    </>
  );
}
