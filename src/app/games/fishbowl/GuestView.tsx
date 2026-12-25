import type { TurnView } from "../../../modules/games/fishbowl/view.ts";
import {
  Button,
  Card,
  Columns,
  RejectionNotice,
  StatusNotice,
  Title,
} from "../../components/ui.tsx";
import { type Send, useAction } from "../../lib/useAction.ts";
import { text } from "../../text.ts";
import { guestsOf, nicknameOf, type Snapshot } from "./participants.ts";
import { PromptForm } from "./PromptForm.tsx";
import {
  FinalResult,
  Scene,
  Scoreboard,
  Timer,
  TurnHeading,
  TurnResult,
} from "./TurnParts.tsx";

type StepProps = { snapshot: Snapshot; send: Send };
type Props = StepProps & { serverNow: () => number };
type TurnProps = { turn: TurnView; send: Send };

function Lobby({ snapshot }: { snapshot: Snapshot }) {
  const { maxPairs, turnsPerTeam, turnSeconds } = snapshot.view.settings;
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
          <div>{text.lobby.maxPairs(maxPairs)}</div>
          <div>{text.lobby.turns(turnsPerTeam)}</div>
          <div>{text.lobby.seconds(turnSeconds)}</div>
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
  const { matchId, view } = snapshot;
  const { maxPairs } = view.settings;
  const own = view.ownSubmissions;
  const counts = Object.values(view.submissionCounts);
  // Offer one empty slot at a time, so that submitting fewer feels normal.
  const slots = Array.from({ length: maxPairs }, (_, slot) => slot);
  const empty = slots.find((slot) => !own.some((pair) => pair.slot === slot));
  return (
    <>
      <p>{text.collecting.howTo}</p>
      <p>
        <strong>{text.collecting.progress(own.length, maxPairs)}</strong>
        {own.length === 0 && ` ${text.collecting.private}`}
        {own.length > 0 && empty !== undefined && ` ${text.collecting.optional}`}
      </p>
      <p>
        {text.collecting.others(
          counts.filter((n) => n > 0).length,
          counts.length
        )}
      </p>
      <Columns>
        {slots
          .filter((slot) => slot === empty || own.some((o) => o.slot === slot))
          .map((slot) => {
            const stored = own.find((pair) => pair.slot === slot);
            return (
              <PromptForm
                key={`${matchId}:${slot}:${stored?.revision ?? 0}`}
                slot={slot}
                stored={stored}
                send={send}
              />
            );
          })}
      </Columns>
    </>
  );
}

function GetReady({ turn, send }: TurnProps) {
  const { busy, rejection, run } = useAction(send);
  return (
    <Card>
      <h2>{text.play.yourTurn}</h2>
      <p>{text.play.howToGive}</p>
      {turn.ready ? (
        <StatusNotice>{text.play.waitForHost}</StatusNotice>
      ) : (
        <Button
          disabled={busy}
          onClick={() => void run({ type: "fishbowl.ready", turnId: turn.id })}
        >
          {text.play.imReady}
        </Button>
      )}
      <RejectionNotice rejection={rejection} />
    </Card>
  );
}

function GiveClues({
  turn,
  send,
  canPass,
}: TurnProps & { canPass: boolean }) {
  const { busy, done, rejection, run } = useAction(send);
  return (
    <Card aria-label={text.play.scene}>
      <Scene turn={turn} />
      <p>{text.play.doNotSay}</p>
      {canPass && (
        <>
          <Button
            disabled={busy || done}
            onClick={() =>
              void run({
                type: "fishbowl.pass",
                turnId: turn.id,
                sceneRevision: turn.sceneRevision,
              })
            }
          >
            {text.play.pass}
          </Button>
          <p>
            <small>{text.play.passHint}</small>
          </p>
        </>
      )}
      <RejectionNotice rejection={rejection} />
    </Card>
  );
}

function CurrentTurn({
  snapshot,
  send,
  serverNow,
  turn,
}: Props & { turn: TurnView }) {
  const { me, view } = snapshot;
  const performing = turn.performerId === me.id;
  const teamName = text.teamNames[turn.team]!;

  if (view.phase === "TURN_READY") {
    return performing ? (
      <GetReady turn={turn} send={send} />
    ) : (
      <Card>
        {text.play.nextUp(nicknameOf(snapshot, turn.performerId), teamName)}
      </Card>
    );
  }
  if (view.phase === "ACTIVE") {
    return (
      <>
        <Timer turn={turn} serverNow={serverNow} />
        {performing ? (
          <GiveClues
            turn={turn}
            send={send}
            canPass={
              view.passesLeft[turn.team]! > 0 &&
              !turn.credited.place &&
              !turn.credited.action
            }
          />
        ) : (
          <Card aria-label={text.play.scene}>
            <h2>
              {view.teams[turn.team]!.includes(me.id)
                ? text.play.guess
                : text.play.listen(teamName)}
            </h2>
            <Scene turn={turn} />
          </Card>
        )}
      </>
    );
  }
  return (
    <Card>
      <TurnResult turn={turn} />
    </Card>
  );
}

export function GuestView({ snapshot, send, serverNow }: Props) {
  const { me, view } = snapshot;
  if (view.phase === "LOBBY") return <Lobby snapshot={snapshot} />;

  const team = view.teams.findIndex((ids) => ids.includes(me.id));
  const turn = view.turns.at(-1);
  const watching = team === -1 && (
    <StatusNotice>{text.play.watching}</StatusNotice>
  );

  if (view.phase === "FINISHED") {
    return (
      <>
        <FinalResult snapshot={snapshot} />
        <Columns>
          <Scoreboard snapshot={snapshot} />
          <Card>{text.result.guestWaiting}</Card>
        </Columns>
      </>
    );
  }
  if (turn) {
    return (
      <>
        <TurnHeading snapshot={snapshot} />
        {watching}
        <Columns key={turn.id}>
          <CurrentTurn
            snapshot={snapshot}
            send={send}
            serverNow={serverNow}
            turn={turn}
          />
          <Scoreboard snapshot={snapshot} />
        </Columns>
      </>
    );
  }
  if (watching) {
    return (
      <>
        <Title>Fishbowl</Title>
        {watching}
      </>
    );
  }
  return (
    <>
      <Title>{text.collecting.yourTeam(text.teamNames[team]!)}</Title>
      <p>
        {text.collecting.teammates(
          view.teams[team]!
            .filter((id) => id !== me.id)
            .map((id) => nicknameOf(snapshot, id))
            .join(", ")
        )}
      </p>
      {view.phase === "COLLECTING" ? (
        <Collecting snapshot={snapshot} send={send} />
      ) : (
        <p>{text.play.guestReady}</p>
      )}
    </>
  );
}
