import { useEffect, useReducer } from "react";
import styled from "styled-components";
import { parts } from "../../../modules/games/fishbowl/limits.ts";
import type { TurnView } from "../../../modules/games/fishbowl/view.ts";
import { Card, Title } from "../../components/ui.tsx";
import { text } from "../../text.ts";
import { nicknameOf, type Snapshot } from "./participants.ts";

const REFRESH_MS = 200;

const Seconds = styled.div`
  font-size: 4.5rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
`;

type TimerProps = { turn: TurnView; serverNow: () => number };

/** Counts down on the server's clock. Only the server ends the turn. */
export function Timer({ turn, serverNow }: TimerProps) {
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const timer = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  if (turn.openedAt === null || turn.deadlineAt === null) return null;
  const now = serverNow();
  const left = Math.max(0, turn.deadlineAt - now);
  const early = now < (turn.openedAt + turn.deadlineAt) / 2;
  return (
    <Card>
      <div>{text.play.secondsLeft}</div>
      <Seconds role="timer">{Math.ceil(left / 1000)}</Seconds>
      <div>{left === 0 ? text.play.timeUp : early && text.play.bonus}</div>
    </Card>
  );
}

const Parts = styled.dl`
  display: grid;
  gap: 1rem;
  margin: 0;

  dt {
    color: #c5cde3;
  }

  dd {
    margin: 0;
    font-size: 1.75rem;
    font-weight: 700;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }

  small {
    color: #fca311;
  }
`;

/** Shows the parts this viewer may read, and which of them were guessed. */
export const Scene = ({ turn }: { turn: TurnView }) => (
  <Parts>
    {parts.map((part) => (
      <div key={part}>
        <dt>
          {text.partNames[part]}{" "}
          {turn.credited[part] && <small>✓ {text.play.guessed}</small>}
          {!turn.credited[part] && turn.closeReason && (
            <small>{text.play.notGuessed}</small>
          )}
        </dt>
        <dd>{turn.scene[part] ?? text.play.hidden}</dd>
      </div>
    ))}
  </Parts>
);

const Scores = styled.dl`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  margin: 0;

  dd {
    margin: 0;
    font-size: 2.25rem;
    font-weight: 700;
    line-height: 1.2;
  }
`;

export function Scoreboard({ snapshot: { me, view } }: { snapshot: Snapshot }) {
  return (
    <Card aria-label={text.play.score}>
      <h2>{text.play.score}</h2>
      <Scores>
        {view.scores.map((score, team) => (
          <div key={text.teamNames[team]}>
            <dt>
              {text.teamNames[team]}
              {view.teams[team]!.includes(me.id) && ` (${text.play.you})`}
            </dt>
            <dd>{score}</dd>
          </div>
        ))}
      </Scores>
    </Card>
  );
}

export function TurnHeading({ snapshot }: { snapshot: Snapshot }) {
  const { view } = snapshot;
  const turn = view.turns.at(-1)!;
  return (
    <>
      <Title>{text.play.turn(turn.number, view.totalTurns)}</Title>
      <p>
        {text.play.performer(
          nicknameOf(snapshot, turn.performerId),
          text.teamNames[turn.team]!
        )}
      </p>
    </>
  );
}

/** What a finished turn was about and what it earned. */
export const TurnResult = ({ turn }: { turn: TurnView }) => (
  <>
    <h2>{text.result.earned(text.teamNames[turn.team]!, turn.points)}</h2>
    <p>
      {turn.closeReason && text.result.reasons[turn.closeReason]}
      {turn.points > parts.length && ` ${text.result.bonus}`}
    </p>
    <Scene turn={turn} />
    {turn.corrections.map(({ part, credited, reason, at }) => (
      <p key={`${at}:${part}`}>
        {text.result.corrected(part, credited, reason)}
      </p>
    ))}
  </>
);

const Recap = styled.ol`
  display: grid;
  gap: 0.75rem;
  margin: 0;
  padding-left: 1.5rem;
  overflow-wrap: anywhere;
`;

export function FinalResult({ snapshot }: { snapshot: Snapshot }) {
  const { view } = snapshot;
  const winners = (view.ranks ?? []).flatMap((rank, team) =>
    rank === 1 ? [text.teamNames[team]!] : []
  );
  return (
    <>
      <Title>
        {winners.length === 1
          ? text.result.wins(winners[0]!)
          : text.result.tie}
      </Title>
      <Card style={{ marginTop: "1.5rem" }}>
        <h2>{text.result.recap}</h2>
        <Recap>
          {view.turns.map((turn) => (
            <li key={turn.id}>
              {text.teamNames[turn.team]}, {nicknameOf(snapshot, turn.performerId)}
              : {text.play.points(turn.points)}
              <br />
              <small>
                {parts
                  .map(
                    (part) =>
                      `${turn.credited[part] ? "✓" : "✗"} ${turn.scene[part]}`
                  )
                  .join("  ")}
              </small>
            </li>
          ))}
        </Recap>
      </Card>
    </>
  );
}
