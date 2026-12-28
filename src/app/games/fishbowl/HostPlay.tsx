import { useState } from "react";
import styled from "styled-components";

import type { Snapshot } from "./participants.ts";
import type { Send } from "@/app/lib/useAction.ts";
import type { ErrorCode } from "@/types/protocol.ts";

import { ErrorNotice, RejectionNotice } from "@/app/components/ErrorNotice.tsx";
import { Popup } from "@/app/components/Popup.tsx";
import { Names, Question } from "@/app/components/Question.tsx";
import { Button, PlainButton } from "@/app/components/ui.tsx";
import { errorCodeOf } from "@/app/lib/api.ts";
import { useAction } from "@/app/lib/useAction.ts";
import { text } from "@/app/text.ts";

import { FixScore } from "./FixScore.tsx";
import { HostFinal } from "./HostFinal.tsx";
import { HostReady } from "./HostReady.tsx";
import { HostTurn } from "./HostTurn.tsx";
import { nicknameOf } from "./participants.ts";
import { RoundOver } from "./RoundOver.tsx";
import { TeamIcon } from "./TeamIcon.tsx";
import { teamFills, teamTints } from "./teams.ts";

const Again = styled(Button)`
  min-height: 3.6rem;
  padding-inline: 2.4rem;
  border-radius: 1.25rem;
  font-size: 1.65rem;
`;

const Stand = styled(PlainButton)`
  min-height: 44px;
  padding: 0.25em 1em 0.3em;
  border-radius: 0.6em;
  font-size: 1.4em;
  font-weight: 700;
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
  const absent = nicknameOf(snapshot, next.performerId);
  const others = teams[next.team]!.filter((id) => id !== next.performerId);
  return (
    <Popup
      label={text.play.replace(absent)}
      title={text.play.replaceTitle}
      width={48}
      color={teamFills[next.team]!}
      icon={<TeamIcon team={next.team} />}
    >
      <Question>
        <p>{text.play.replaceHint(absent)}</p>
        <Names $count={others.length}>
          {others.map((id) => (
            <li key={id}>
              <Stand
                style={{ background: teamTints[next.team] }}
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
              </Stand>
            </li>
          ))}
        </Names>
      </Question>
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
      <Again disabled={busy} onClick={() => void start()}>
        {busy ? text.result.starting : text.result.again}
      </Again>
      {error && <ErrorNotice large {...text.error(error)} />}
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
      team={turn.team}
      guesses={guesses}
      finished={phase === "FINISHED"}
      send={send}
    />
  );
  if (phase === "FINISHED") {
    return (
      <HostFinal
        snapshot={snapshot}
        playAgain={<PlayAgain playAgain={playAgain} />}
        fixScore={fixScore}
      />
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
    turn && (
      <HostTurn
        key={turn.id}
        snapshot={snapshot}
        turn={turn}
        serverNow={serverNow}
      />
    )
  );
}
