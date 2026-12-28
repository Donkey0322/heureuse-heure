import styled from "styled-components";

import type { Snapshot } from "./participants.ts";
import type { TurnView } from "@/modules/games/fishbowl/view.ts";

import { ROUND_COUNT } from "@/modules/games/fishbowl/limits.ts";

import { Card, Title } from "@/app/components/ui.tsx";
import { text } from "@/app/text.ts";

import { bounce } from "./bounce.ts";
import { nicknameOf } from "./participants.ts";
import { teamColors } from "./teams.ts";
import { useSecondsLeft } from "./useSecondsLeft.ts";

/** What every screen in the room may show while a match is being played. */

const Heading = styled.header<{ $ready: boolean }>`
  text-align: center;
  position: relative;
  @media (min-width: 56rem) {
    &::before {
      content: ${({ $ready }) => ($ready ? "none" : '""')};
      position: absolute;
      left: 9%;
      top: 8%;
      width: 14%;
      height: 90%;
      background: url(/cheer.webp) center / contain no-repeat;
      transform: rotate(-8deg);
    }
  }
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

const Digits = styled.div<{ $urgent: boolean }>`
  position: relative;
  isolation: isolate;
  /* The full width, so that the burst behind the digits is not squeezed. */
  width: 100%;
  margin: 0.12em 0;
  font-size: var(--clock-size, min(6rem, 21vw));
  color: ${({ $urgent }) => ($urgent ? "#ff689f" : "var(--ink)")};
  letter-spacing: 0.045em;
  white-space: nowrap;
  &[data-wide="true"] {
    font-size: min(10rem, 13vw, 22cqw);
  }
  -webkit-text-stroke: ${({ $urgent }) => ($urgent ? ".045em" : "0")} var(--ink);
  paint-order: stroke fill;
  text-shadow: 0 0.034em
    ${({ $urgent }) => ($urgent ? "var(--ink)" : "var(--lilac)")};
  span {
    display: inline-block;
  }
  &[data-last="true"] {
    span {
      animation: ${bounce} 0.44s ease-out;
    }
    &::before {
      content: "";
      position: absolute;
      z-index: -1;
      inset: -0.12em 0;
      margin: auto;
      max-width: 2em;
      background: var(--lemon);
      clip-path: polygon(
        0 45%,
        21% 35%,
        12% 5%,
        40% 16%,
        53% 0,
        63% 15%,
        86% 3%,
        80% 31%,
        100% 39%,
        84% 57%,
        98% 85%,
        69% 78%,
        54% 100%,
        39% 82%,
        8% 96%,
        19% 65%
      );
      animation: ${bounce} 0.5s ease-out;
    }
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

const URGENT_SECONDS = 10;

type ClockProps = { seconds: number; small?: boolean };

export const Clock = ({ seconds, small = false }: ClockProps) => (
  <Digits
    data-wide={seconds >= 100}
    data-last={seconds <= 5}
    role="timer"
    aria-label={text.play.secondsLeft}
    $urgent={seconds <= URGENT_SECONDS}
    style={small ? { fontSize: "3.5rem" } : undefined}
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
    <Heading $ready={ready}>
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
