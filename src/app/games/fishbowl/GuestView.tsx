import styled from "styled-components";

import type { Snapshot } from "./participants.ts";
import type { Send } from "@/app/lib/useAction.ts";

import { Card, Title } from "@/app/components/ui.tsx";
import { text } from "@/app/text.ts";

import { GiveClues } from "./ClueGiver.tsx";
import { GuestFinal } from "./GuestFinal.tsx";
import { GuestLobby, LateGuest } from "./GuestLobby.tsx";
import { nicknameOf } from "./participants.ts";
import { PromptForm } from "./PromptForm.tsx";
import { teamFills, teamIcons } from "./teams.ts";
import { Waiting } from "./Waiting.tsx";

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
  const { phase, secret, turn } = snapshot.view;
  if (turn && secret && phase === "ACTIVE") {
    return (
      <GiveClues
        key={turn.id}
        turn={turn}
        secret={secret}
        send={send}
        serverNow={serverNow}
      />
    );
  }
  return <Waiting snapshot={snapshot} send={send} serverNow={serverNow} />;
}

export function GuestView({ snapshot, send, serverNow }: Props) {
  const { me, view } = snapshot;
  if (view.phase === "LOBBY") return <GuestLobby snapshot={snapshot} />;
  if (view.phase === "FINISHED") {
    return <GuestFinal snapshot={snapshot} />;
  }
  if (view.phase === "COLLECTING") {
    if (view.teams.flat().includes(me.id)) {
      return <Collecting snapshot={snapshot} send={send} />;
    }
    return <LateGuest snapshot={snapshot} />;
  }
  return <Playing snapshot={snapshot} send={send} serverNow={serverNow} />;
}
