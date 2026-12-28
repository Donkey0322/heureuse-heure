import styled from "styled-components";

import type { Send } from "../../lib/useAction.ts";
import type { Snapshot } from "./participants.ts";

import { Art } from "../../components/Scenes.tsx";
import { Card, Columns, StatusNotice, Title } from "../../components/ui.tsx";
import { text } from "../../text.ts";

import { GiveClues, StartTurn } from "./ClueGiver.tsx";
import { FinalResult } from "./FinalResult.tsx";
import { guestsOf, nicknameOf } from "./participants.ts";
import { PromptForm } from "./PromptForm.tsx";
import { RoundHeading, Stage, TurnResult } from "./Stage.tsx";
import { TeamBoard } from "./TeamBoard.tsx";
import { teamFills, teamIcons } from "./teams.ts";

const Standby = styled.header`
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 0.75rem;
  > div:first-child {
    width: min(43vw, 12rem);
  }
  h1 {
    font-size: clamp(2rem, 5vw, 2.7rem);
  }
  span {
    display: inline-block;
    padding: 0.1em 0.8em;
    background: var(--mint);
    border: var(--edge);
    border-radius: 1em;
    font-weight: 700;
    margin-bottom: 0.45rem;
  }
  @media (max-width: 38rem) {
    flex-direction: column;
  }
`;

const LookUp = styled.div`
  text-align: center;
  font-size: 1.4rem;
  font-weight: 700;
  img {
    display: block;
    height: 13svh;
    margin: 0.5rem auto;
  }
`;

const YourTeam = styled.div<{ $color: string }>`
  width: fit-content;
  margin: 0.25rem auto 0.9rem;
  padding: 0.25rem 1rem;
  border: var(--edge);
  border-radius: 1.25rem;
  background: ${({ $color }) => $color};
  text-align: center;
`;

const HowTo = styled.div`
  max-width: 21rem;
  margin: 0.6rem auto 1.4rem;
  text-align: center;
  text-wrap: balance;
`;

const YourNames = styled(Card)`
  padding: 1.1rem 1.25rem 1.25rem;

  header {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.75rem;
    margin-bottom: 0.9rem;
  }
  h2 {
    margin: 0;
  }
  form + form {
    margin-top: 1rem;
  }
`;

const Below = styled.div`
  /* Below a long list, this keeps the text clear of the waves. */
  margin: 1.4rem 0 4rem;
  text-align: center;
  font-size: 1rem;
  line-height: 1.7;
`;

type StepProps = { snapshot: Snapshot; send: Send };
type Props = StepProps & { serverNow: () => number };

function Lobby({ snapshot }: { snapshot: Snapshot }) {
  const { maxPrompts, turnSeconds } = snapshot.view.settings;
  return (
    <>
      <Standby>
        <Art $scene="waiting" />
        <div>
          <span>Fishbowl</span>
          <Title>{text.lobby.waiting}</Title>
          <p>
            <strong>{nicknameOf(snapshot, snapshot.me.id)}</strong>,{" "}
            {text.lobby.guestWaiting}
          </p>
        </div>
      </Standby>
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
  const teammates = view.teams[team]!.filter((id) => id !== me.id)
    .map((id) => nicknameOf(snapshot, id))
    .join(", ");
  return (
    <>
      <YourTeam $color={teamFills[team]!}>
        <span aria-hidden="true">{teamIcons[team]}</span>{" "}
        <strong>{text.teamNames[team]}</strong> ·{" "}
        {text.collecting.teammates(teammates)}
      </YourTeam>
      <Title>{text.collecting.title}</Title>
      <HowTo>{text.collecting.howTo}</HowTo>
      <YourNames>
        <header>
          <h2>{text.collecting.own}</h2>
          <div>{text.collecting.progress(own.length, maxPrompts)}</div>
        </header>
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
      </YourNames>
      <Below>
        <div>
          <span aria-hidden="true">🔒</span> {text.collecting.private}
        </div>
        <div>
          {text.collecting.others(
            counts.filter((n) => n > 0).length,
            counts.length
          )}
        </div>
      </Below>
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
      {view.phase === "ACTIVE" && !watching && (
        <LookUp>
          <img src="/cheer.webp" alt="" />
          {text.play.noPhone}
        </LookUp>
      )}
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
      {turn?.performerId === me.id && next && (
        <p style={{ textAlign: "center" }}>{text.result.askHost}</p>
      )}
      <TeamBoard snapshot={snapshot} />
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
        {view.turn?.performerId === me.id && <p>{text.result.askHost}</p>}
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
