import { Card, Columns, StatusNotice, Title } from "../../components/ui.tsx";
import type { Send } from "../../lib/useAction.ts";
import { text } from "../../text.ts";
import { CorrectTurn, GiveClues, StartTurn } from "./ClueGiver.tsx";
import { FinalResult } from "./FinalResult.tsx";
import { guestsOf, nicknameOf, type Snapshot } from "./participants.ts";
import { PromptForm } from "./PromptForm.tsx";
import { RoundHeading, Stage, TurnResult } from "./Stage.tsx";
import { TeamBoard } from "./TeamBoard.tsx";

type StepProps = { snapshot: Snapshot; send: Send };
type Props = StepProps & { serverNow: () => number };

function Lobby({ snapshot }: { snapshot: Snapshot }) {
  const { maxPrompts, turnSeconds } = snapshot.view.settings;
  return (
    <>
      <Title>Fishbowl</Title>
      <p>
        <strong>{nicknameOf(snapshot, snapshot.me.id)}</strong>,{" "}
        {text.lobby.guestWaiting}
      </p>
      <Columns>
        <Card>
          <h2>{text.lobby.rules}</h2>
          <p>{text.lobby.write(maxPrompts)}</p>
          <p>{text.lobby.play(turnSeconds)}</p>
          <p>{text.lobby.threeRounds}</p>
          <ol>
            {text.rounds.map(({ name }) => (
              <li key={name}>{name}</li>
            ))}
          </ol>
        </Card>
        <Card>
          <h2>{text.lobby.joined(guestsOf(snapshot).length)}</h2>
          <div>{text.join.room(snapshot.pin)}</div>
        </Card>
      </Columns>
    </>
  );
}

function Collecting({ snapshot, send }: StepProps) {
  const { matchId, me, view } = snapshot;
  const { maxPrompts } = view.settings;
  const team = view.teams.findIndex((ids) => ids.includes(me.id));
  const own = view.ownSubmissions;
  const counts = Object.values(view.submissionCounts);
  // Offer one empty slot at a time, so that submitting fewer feels normal.
  const slots = Array.from({ length: maxPrompts }, (_, slot) => slot);
  const empty = slots.find((slot) => !own.some((each) => each.slot === slot));
  const teammates = view.teams[team]!
    .filter((id) => id !== me.id)
    .map((id) => nicknameOf(snapshot, id))
    .join(", ");
  return (
    <>
      <div>
        {text.collecting.yourTeam(text.teamNames[team]!)}.{" "}
        {text.collecting.teammates(teammates)}
      </div>
      <Title>{text.collecting.title}</Title>
      <p>
        {text.collecting.howTo} {text.collecting.private}
      </p>
      <p>
        <strong>{text.collecting.progress(own.length, maxPrompts)}</strong>{" "}
        {text.collecting.others(
          counts.filter((n) => n > 0).length,
          counts.length
        )}
      </p>
      {slots
        .filter((slot) => slot === empty || own.some((o) => o.slot === slot))
        .map((slot) => {
          const stored = own.find((each) => each.slot === slot);
          return (
            <PromptForm
              key={`${matchId}:${slot}:${stored?.revision ?? 0}`}
              slot={slot}
              stored={stored}
              send={send}
            />
          );
        })}
    </>
  );
}

function Playing({ snapshot, send, serverNow }: Props) {
  const { me, view } = snapshot;
  const { next, secret, turn } = view;
  const watching = !view.teams.flat().includes(me.id);

  if (turn && secret && view.phase === "ACTIVE") {
    return (
      <>
        <RoundHeading snapshot={snapshot} />
        <GiveClues
          key={turn.id}
          turn={turn}
          secret={secret}
          send={send}
          serverNow={serverNow}
        />
      </>
    );
  }
  return (
    <>
      <RoundHeading snapshot={snapshot} />
      {watching && <StatusNotice>{text.play.watching}</StatusNotice>}
      <div style={{ marginTop: "1rem" }}>
        {next?.performerId === me.id ? (
          <>
            <TurnResult snapshot={snapshot} />
            <StartTurn key={view.version} version={view.version} send={send} />
          </>
        ) : (
          <Stage snapshot={snapshot} serverNow={serverNow} />
        )}
      </div>
      {turn && secret && (
        <CorrectTurn turn={turn} secret={secret} send={send} />
      )}
      <TeamBoard snapshot={snapshot} />
      {view.phase === "ACTIVE" && !watching && <p>{text.play.noPhone}</p>}
    </>
  );
}

export function GuestView({ snapshot, send, serverNow }: Props) {
  const { me, view } = snapshot;
  if (view.phase === "LOBBY") return <Lobby snapshot={snapshot} />;
  if (view.phase === "FINISHED") {
    return (
      <>
        <FinalResult snapshot={snapshot} />
        {view.turn && view.secret && (
          <CorrectTurn turn={view.turn} secret={view.secret} send={send} />
        )}
        <p>{text.result.guestWaiting}</p>
      </>
    );
  }
  if (view.phase === "COLLECTING") {
    if (view.teams.flat().includes(me.id)) {
      return <Collecting snapshot={snapshot} send={send} />;
    }
    return (
      <>
        <Title>Fishbowl</Title>
        <StatusNotice>{text.play.watching}</StatusNotice>
      </>
    );
  }
  return <Playing snapshot={snapshot} send={send} serverNow={serverNow} />;
}
