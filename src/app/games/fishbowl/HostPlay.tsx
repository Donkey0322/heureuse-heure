import { useState } from "react";
import styled from "styled-components";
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
import { nicknameOf, type Snapshot } from "./participants.ts";
import { RoundHeading, Stage } from "./Stage.tsx";
import { TeamBoard } from "./TeamBoard.tsx";

const Teammates = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  justify-content: center;

  button {
    width: auto;
  }
`;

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
      <Teammates>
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
      </Teammates>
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
  if (snapshot.view.phase === "FINISHED") {
    return (
      <>
        <FinalResult snapshot={snapshot} />
        <PlayAgain playAgain={playAgain} />
      </>
    );
  }
  return (
    <>
      <RoundHeading snapshot={snapshot} />
      <TeamBoard snapshot={snapshot}>
        <Stage snapshot={snapshot} serverNow={serverNow}>
          <ReplaceClueGiver
            key={snapshot.view.version}
            snapshot={snapshot}
            send={send}
          />
        </Stage>
      </TeamBoard>
    </>
  );
}
