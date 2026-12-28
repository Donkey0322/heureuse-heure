import styled from "styled-components";

import type { Snapshot } from "./participants.ts";
import type { TurnView } from "@/modules/games/fishbowl/view.ts";

import { ROUND_COUNT } from "@/modules/games/fishbowl/limits.ts";

import { Card, Title } from "@/app/components/ui.tsx";
import { text } from "@/app/text.ts";

import { bounce } from "./bounce.ts";
import { nicknameOf } from "./participants.ts";
import { teamColors } from "./teams.ts";
import { LAST_SECONDS, urgentColor, useSecondsLeft } from "./useSecondsLeft.ts";

/** What every screen in the room may show while a match is being played. */

const Heading = styled.header`
  text-align: center;
  > div:first-child {
    display: inline-block;
    border: var(--edge);
    background: var(--lemon);
    border-radius: 2rem;
    padding: 0.1rem 1rem;
    font-weight: 700;
  }
  h1 {
    font-size: clamp(1.7rem, 7vw, 4rem);
  }
  > div:last-child {
    font-size: 1rem;
    @media (min-width: 75rem) {
      /* Also without a last result, so that nothing moves as a turn starts. */
      min-height: 1.4em;
      font-size: 1.3rem;
      font-weight: 600;
    }
  }
  /* Room to breathe on a phone, as far as its height allows. */
  @media (max-width: 48rem) {
    padding: clamp(0rem, 1.4svh, 0.8rem) 0 clamp(0.1rem, 1svh, 0.6rem);
    h1 {
      margin: clamp(0.1rem, 1.1svh, 0.6rem) 0 clamp(0rem, 0.5svh, 0.3rem);
      font-size: 2rem;
    }
  }
`;

const Digits = styled.div<{ $color?: string }>`
  margin: 0.12em 0;
  font-size: var(--clock-size, min(6rem, 21vw));
  color: ${({ $color }) => $color ?? "var(--ink)"};
  letter-spacing: 0.045em;
  white-space: nowrap;
  -webkit-text-stroke: ${({ $color }) => ($color ? ".045em" : "0")} var(--ink);
  paint-order: stroke fill;
  text-shadow: 0 0.034em
    ${({ $color }) => ($color ? "var(--ink)" : "var(--lilac)")};
  span {
    display: inline-block;
  }
  &[data-last="true"] span {
    animation: ${bounce} 0.44s ease-out;
  }
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
`;

const RoundBanner = styled.div`
  background: var(--lemon);
  border-radius: 1rem;
  padding: 0.35rem;
  animation: ${bounce} 0.6s ease-out;
`;

export const Clock = ({ seconds }: { seconds: number }) => (
  <Digits
    data-last={seconds <= LAST_SECONDS}
    role="timer"
    aria-label={text.play.secondsLeft}
    $color={urgentColor(seconds)}
  >
    <span key={seconds}>{seconds}</span>
  </Digits>
);

const Center = styled(Card)`
  container-type: inline-size;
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

/** What the last turn earned, in one line. */
function LastTurn({ turn }: { turn: TurnView }) {
  return (
    <>
      <strong style={{ color: teamColors[turn.team] }}>
        {text.result.earned(text.teamNames[turn.team]!, turn.points)}
      </strong>
      {turn.closeReason === "deadline" && <> · {text.result.deadline}</>}
    </>
  );
}

type HeadingProps = {
  snapshot: Snapshot;
  /** The rule is shown elsewhere, so the last result takes its place. */
  ready?: boolean;
};

export function RoundHeading({
  snapshot: { view },
  ready = false,
}: HeadingProps) {
  const round = text.rounds[view.round]!;
  return (
    <Heading>
      <div>{text.play.round(view.round + 1, ROUND_COUNT)}</div>
      <Title>{round.name}</Title>
      <div>
        {ready ? view.turn && <LastTurn turn={view.turn} /> : round.rule}
      </div>
    </Heading>
  );
}

type Props = { snapshot: Snapshot; serverNow: () => number };

function Countdown({ snapshot, serverNow, turn }: Props & { turn: TurnView }) {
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
      {roundOver && (
        <RoundBanner>
          <Large>{text.result.roundOver(turn.round + 1)}</Large>
        </RoundBanner>
      )}
      <Large style={{ color: teamColors[turn.team] }}>
        {text.result.earned(text.teamNames[turn.team]!, turn.points)}
      </Large>
      {roundOver && <p>{text.result.empty}</p>}
      {turn.closeReason === "deadline" && <p>{text.result.deadline}</p>}
    </Center>
  );
}

/** The turn in progress, or the last result and who is next. */
export function Stage({ snapshot, serverNow }: Props) {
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
      </Center>
    </>
  );
}
