import type { ReactNode } from "react";
import styled from "styled-components";
import { ROUND_COUNT } from "../../../modules/games/fishbowl/limits.ts";
import type { TurnView } from "../../../modules/games/fishbowl/view.ts";
import { Card, Title } from "../../components/ui.tsx";
import { text } from "../../text.ts";
import { nicknameOf, type Snapshot } from "./participants.ts";
import { teamColors } from "./teams.ts";
import { useSecondsLeft } from "./useSecondsLeft.ts";

/** What every screen in the room may show while a match is being played. */

const Digits = styled.div<{ $urgent: boolean }>`
  color: ${({ $urgent }) => ($urgent ? "#ff8a7a" : "inherit")};
  font-size: 7rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
`;

const URGENT_SECONDS = 10;

type ClockProps = { seconds: number; small?: boolean };

export const Clock = ({ seconds, small = false }: ClockProps) => (
  <Digits
    role="timer"
    aria-label={text.play.secondsLeft}
    $urgent={seconds <= URGENT_SECONDS}
    style={small ? { fontSize: "3.5rem" } : undefined}
  >
    {seconds}
  </Digits>
);

const Center = styled(Card)`
  text-align: center;

  & + & {
    margin-top: 1rem;
  }

  p {
    margin: 0.25rem 0;
  }
`;

const Large = styled.p`
  font-size: 1.75rem;
  font-weight: 700;
  line-height: 1.3;
  overflow-wrap: anywhere;
`;

export function RoundHeading({ snapshot: { view } }: { snapshot: Snapshot }) {
  const round = text.rounds[view.round]!;
  return (
    <>
      <div>{text.play.round(view.round + 1, ROUND_COUNT)}</div>
      <Title>{round.name}</Title>
      <div>{round.rule}</div>
    </>
  );
}

type Props = { snapshot: Snapshot; serverNow: () => number };

function Countdown({
  snapshot,
  serverNow,
  turn,
}: Props & { turn: TurnView }) {
  const { me, view } = snapshot;
  const seconds = useSecondsLeft(turn, serverNow);
  const team = view.teams.findIndex((ids) => ids.includes(me.id));
  const teamName = text.teamNames[turn.team]!;
  return (
    <Center>
      <Large>
        <span style={{ color: teamColors[turn.team] }}>
          {nicknameOf(snapshot, turn.performerId)}
        </span>{" "}
        {text.play.givesClues}
      </Large>
      <Clock seconds={seconds} />
      <p>
        {seconds === 0
          ? text.play.timeUp
          : team === -1
            ? text.play.guessing(teamName)
            : team === turn.team
              ? text.play.yourTeamGuesses
              : text.play.otherTeamGuesses(teamName)}
      </p>
      <p>{text.play.left(view.prompts.left, view.prompts.total)}</p>
    </Center>
  );
}

/** What the turn that just ended earned. */
export function TurnResult({ snapshot: { view } }: { snapshot: Snapshot }) {
  const { turn } = view;
  if (!turn) return null;
  // Taking back a mistaken tap may have put a name into the bowl again.
  const roundOver = view.round > turn.round;
  return (
    <Center>
      {roundOver && <Large>{text.result.roundOver(turn.round + 1)}</Large>}
      <Large style={{ color: teamColors[turn.team] }}>
        {text.result.earned(text.teamNames[turn.team]!, turn.points)}
      </Large>
      {roundOver && <p>{text.result.empty}</p>}
      {turn.closeReason === "deadline" && <p>{text.result.deadline}</p>}
    </Center>
  );
}

/** The turn in progress, or the last result and who is next. */
export function Stage({
  snapshot,
  serverNow,
  children,
}: Props & { children?: ReactNode }) {
  const { turn, next } = snapshot.view;
  if (!next) {
    return (
      turn && (
        <Countdown
          key={turn.id}
          snapshot={snapshot}
          serverNow={serverNow}
          turn={turn}
        />
      )
    );
  }
  const name = nicknameOf(snapshot, next.performerId);
  return (
    <>
      <TurnResult snapshot={snapshot} />
      <Center>
        <p>{text.play.nextTeam(text.teamNames[next.team]!)}</p>
        <Large style={{ color: teamColors[next.team] }}>{name}</Large>
        <p>{text.play.waitingForStart(name)}</p>
        {children}
      </Center>
    </>
  );
}
