import { type FormEvent, useState } from "react";
import styled from "styled-components";
import { type Part, parts } from "../../../modules/games/fishbowl/limits.ts";
import type { TurnView } from "../../../modules/games/fishbowl/view.ts";
import type { ErrorCode } from "../../../types/protocol.ts";
import {
  Button,
  Card,
  Columns,
  ErrorNotice,
  Field,
  PlainButton,
  RejectionNotice,
  StatusNotice,
  Title,
} from "../../components/ui.tsx";
import { errorCodeOf } from "../../lib/api.ts";
import { type Send, useAction } from "../../lib/useAction.ts";
import { text } from "../../text.ts";
import { nicknameOf, type Snapshot } from "./participants.ts";
import {
  FinalResult,
  Scene,
  Scoreboard,
  Timer,
  TurnHeading,
  TurnResult,
} from "./TurnParts.tsx";

const Stack = styled.div`
  display: grid;
  gap: 0.75rem;
  margin-top: 1rem;
`;

const LargeButton = styled(Button)`
  min-height: 4rem;
  font-size: 1.25rem;
`;

type StepProps = { snapshot: Snapshot; send: Send };
type TurnProps = StepProps & { turn: TurnView };

function AdvanceButton({
  snapshot: { view },
  send,
  label,
}: StepProps & { label: string }) {
  const { busy, done, rejection, run } = useAction(send);
  return (
    <>
      <Button
        disabled={busy || done}
        onClick={() =>
          void run({ type: "fishbowl.advance", expectedVersion: view.version })
        }
      >
        {label}
      </Button>
      <RejectionNotice rejection={rejection} />
    </>
  );
}

function BeforeTurn({ snapshot, send, turn }: TurnProps) {
  const { view } = snapshot;
  const starting = useAction(send);
  const replacing = useAction(send);
  const name = nicknameOf(snapshot, turn.performerId);
  const teammates = view.teams[turn.team]!.filter(
    (id) => id !== turn.performerId
  );
  return (
    <>
      <Card>
        <StatusNotice>
          {turn.ready
            ? text.play.performerReady(name)
            : text.play.waitingForPerformer(name)}
        </StatusNotice>
        <p>{text.play.keepPrivate}</p>
        <LargeButton
          disabled={!turn.ready || starting.busy || starting.done}
          onClick={() =>
            void starting.run({
              type: "fishbowl.start",
              expectedVersion: view.version,
            })
          }
        >
          {text.play.start}
        </LargeButton>
        <RejectionNotice rejection={starting.rejection} />
      </Card>
      <Card>
        <h2>{text.play.replace}</h2>
        <Stack>
          {teammates.map((id) => (
            <PlainButton
              key={id}
              type="button"
              disabled={replacing.busy || starting.busy || starting.done}
              onClick={() =>
                void replacing.run({
                  type: "fishbowl.substitute",
                  expectedVersion: view.version,
                  performerId: id,
                })
              }
            >
              {nicknameOf(snapshot, id)}
            </PlainButton>
          ))}
        </Stack>
        <RejectionNotice rejection={replacing.rejection} />
      </Card>
    </>
  );
}

function CreditButton({ turn, part, send }: Omit<TurnProps, "snapshot"> & { part: Part }) {
  // One action per part, so that both can be credited in quick succession.
  const { busy, done, rejection, run } = useAction(send);
  return (
    <>
      <LargeButton
        disabled={turn.credited[part] || busy || done}
        onClick={() =>
          void run({
            type: "fishbowl.credit",
            turnId: turn.id,
            sceneRevision: turn.sceneRevision,
            part,
          })
        }
      >
        {text.play.credit(part)}
      </LargeButton>
      <RejectionNotice rejection={rejection} />
    </>
  );
}

function DuringTurn({
  send,
  turn,
  serverNow,
}: Omit<TurnProps, "snapshot"> & { serverNow: () => number }) {
  const { busy, done, rejection, run } = useAction(send);
  return (
    <>
      <Card aria-label={text.play.scene}>
        {turn.sceneRevision > 1 && (
          <StatusNotice>{text.play.passed}</StatusNotice>
        )}
        <Scene turn={turn} />
        <Stack>
          {parts.map((part) => (
            <CreditButton key={part} turn={turn} part={part} send={send} />
          ))}
        </Stack>
      </Card>
      <Timer turn={turn} serverNow={serverNow} />
      <Card>
        <PlainButton
          type="button"
          disabled={busy || done}
          onClick={() => void run({ type: "fishbowl.close", turnId: turn.id })}
        >
          {text.play.end}
        </PlainButton>
        <RejectionNotice rejection={rejection} />
      </Card>
    </>
  );
}

function Correction({ snapshot: { view }, send, turn }: TurnProps) {
  const [part, setPart] = useState<Part | null>(null);
  const [reason, setReason] = useState("");
  const { busy, done, rejection, run } = useAction(send);

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!part) return;
    void run({
      type: "fishbowl.correct",
      expectedVersion: view.version,
      turnId: turn.id,
      part,
      credited: !turn.credited[part],
      reason,
    });
  };
  const change = (each: Part) =>
    turn.credited[each] ? text.result.remove(each) : text.result.count(each);

  if (!part) {
    return (
      <Card>
        <h2>{text.result.correct}</h2>
        <Stack>
          {parts.map((each) => (
            <PlainButton key={each} type="button" onClick={() => setPart(each)}>
              {change(each)}
            </PlainButton>
          ))}
        </Stack>
      </Card>
    );
  }
  return (
    <Card>
      <h2>{change(part)}</h2>
      <form onSubmit={save}>
        <Field>
          {text.result.reason}
          <input
            required
            maxLength={200}
            autoComplete="off"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </Field>
        <Stack>
          <Button type="submit" disabled={!reason.trim() || busy || done}>
            {text.result.save}
          </Button>
          <PlainButton
            type="button"
            disabled={busy || done}
            onClick={() => setPart(null)}
          >
            {text.result.cancel}
          </PlainButton>
        </Stack>
      </form>
      <RejectionNotice rejection={rejection} />
    </Card>
  );
}

function AfterTurn({ snapshot, send, turn }: TurnProps) {
  const last = turn.number === snapshot.view.totalTurns;
  return (
    <>
      <Card>
        <TurnResult turn={turn} />
        <p>
          <small>{text.result.lastChance}</small>
        </p>
        <AdvanceButton
          snapshot={snapshot}
          send={send}
          label={last ? text.result.finish : text.result.next}
        />
      </Card>
      {/* Mounted again after each correction, to start with an empty form. */}
      <Correction
        key={turn.corrections.length}
        snapshot={snapshot}
        send={send}
        turn={turn}
      />
    </>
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
    <Card>
      <p>{text.result.againHint}</p>
      <Button disabled={busy} onClick={() => void start()}>
        {busy ? text.result.starting : text.result.again}
      </Button>
      {error && <ErrorNotice>{text.error(error)}</ErrorNotice>}
    </Card>
  );
}

type Props = StepProps & {
  serverNow: () => number;
  playAgain: () => Promise<unknown>;
};

export function HostPlay({ snapshot, send, serverNow, playAgain }: Props) {
  const { phase, totalTurns, turns } = snapshot.view;
  const turn = turns.at(-1);

  if (phase === "FINISHED") {
    return (
      <>
        <FinalResult snapshot={snapshot} />
        <Columns>
          <Scoreboard snapshot={snapshot} />
          <PlayAgain playAgain={playAgain} />
        </Columns>
      </>
    );
  }
  if (!turn) {
    return (
      <>
        <Title>{text.play.ready}</Title>
        <p>{text.play.readyHint(totalTurns)}</p>
        <AdvanceButton
          snapshot={snapshot}
          send={send}
          label={text.play.begin}
        />
      </>
    );
  }
  return (
    <>
      <TurnHeading snapshot={snapshot} />
      {/* A new turn starts without the previous one's buttons and messages. */}
      <Columns key={turn.id}>
        {phase === "TURN_READY" && (
          <BeforeTurn snapshot={snapshot} send={send} turn={turn} />
        )}
        {phase === "ACTIVE" && (
          <DuringTurn send={send} turn={turn} serverNow={serverNow} />
        )}
        {phase === "REVIEW" && (
          <AfterTurn snapshot={snapshot} send={send} turn={turn} />
        )}
        <Scoreboard snapshot={snapshot} />
      </Columns>
    </>
  );
}
