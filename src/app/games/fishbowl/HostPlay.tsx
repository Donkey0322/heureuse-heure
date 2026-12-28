import { useState } from "react";
import styled from "styled-components";

import type { Snapshot } from "./participants.ts";
import type { Send } from "@/app/lib/useAction.ts";
import type { ErrorCode } from "@/types/protocol.ts";

import { Popup } from "@/app/components/Popup.tsx";
import {
  Button,
  ErrorNotice,
  PlainButton,
  RejectionNotice,
} from "@/app/components/ui.tsx";
import { errorCodeOf } from "@/app/lib/api.ts";
import { useAction } from "@/app/lib/useAction.ts";
import { text } from "@/app/text.ts";

import { FinalResult } from "./FinalResult.tsx";
import { Choices, FixScore } from "./FixScore.tsx";
import { HostReady } from "./HostReady.tsx";
import { nicknameOf } from "./participants.ts";
import { RoundOver } from "./RoundOver.tsx";
import { RoundHeading, Stage } from "./Stage.tsx";
import { TeamBoard } from "./TeamBoard.tsx";

const AfterGame = styled.div`
  margin-top: 1.25rem;
  text-align: center;
`;

/** In a dialog, because it is only needed when a clue giver is missing. */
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
    <Popup
      label={text.play.replace(nicknameOf(snapshot, next.performerId))}
      title={text.play.replaceTitle}
    >
      <Choices>
        {teams[next.team]!.filter((id) => id !== next.performerId).map((id) => (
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
    </Popup>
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
  const { guesses, next, phase, round, turn, version } = snapshot.view;
  const over = next && turn && round > turn.round ? turn : null;
  // After a reload, nobody needs to see the end of the round again.
  const [celebrated, setCelebrated] = useState(over?.id);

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
        <AfterGame>{fixScore}</AfterGame>
      </>
    );
  }
  if (over && over.id !== celebrated) {
    return (
      <RoundOver
        key={over.id}
        view={snapshot.view}
        round={over.round}
        onDone={() => setCelebrated(over.id)}
      />
    );
  }
  if (next) {
    return (
      <HostReady snapshot={snapshot} next={next}>
        <ReplaceClueGiver key={version} snapshot={snapshot} send={send} />
        {fixScore}
      </HostReady>
    );
  }
  return (
    <>
      <RoundHeading snapshot={snapshot} />
      <TeamBoard snapshot={snapshot}>
        <Stage snapshot={snapshot} serverNow={serverNow} />
      </TeamBoard>
    </>
  );
}
