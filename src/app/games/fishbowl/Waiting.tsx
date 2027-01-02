import styled, { keyframes } from "styled-components";

import type { Snapshot } from "./participants.ts";
import type { Send } from "@/app/lib/useAction.ts";
import type { TurnView } from "@/modules/games/fishbowl/view.ts";
import type { ReactNode } from "react";

import { widthOf } from "@/utils/text.ts";

import { text } from "@/app/text.ts";

import { StartTurn } from "./ClueGiver.tsx";
import { nicknameOf } from "./participants.ts";
import {
  Band,
  Facts,
  Frame,
  Inside,
  Members,
  quiet,
  Role,
  Scene,
  ScoreBar,
} from "./PhoneCard.tsx";
import { Countdown, sideways } from "./PhoneTurn.tsx";
import { TeamIcon } from "./TeamIcon.tsx";
import { teamFills } from "./teams.ts";
import { useSecondsLeft } from "./useSecondsLeft.ts";

/** The phone of everyone who is not giving clues at the moment. */

const Order = styled.div`
  text-align: center;
  color: #63475d;
  font-size: 0.95rem;
  font-weight: 600;
`;

/** Wider than this, a title would take three lines. */
const LONG = 16;

/** Leaves room for a button and a band on a small phone. */
const SmallScene = styled(Scene)`
  @media (max-height: 37rem) and (orientation: portrait) {
    width: 11svh;
  }
`;

const shout = keyframes`
  0%, 100% { transform: none; }
  8%, 24% { transform: scale(1.05) rotate(-3deg); }
  16%, 32% { transform: scale(1.05) rotate(2deg); }
  40% { transform: none; }
`;

const Megaphone = styled.img.attrs({ src: "/cheer.webp", alt: "" })`
  flex: none;
  max-width: 90%;
  height: min(11rem, 21svh);
  animation: ${shout} 2.4s ease-in-out infinite;
  @media ${sideways} {
    max-width: 45%;
    height: min(8rem, 30svh);
  }
`;

/** What the last turn brought. */
const News = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.4rem;
  padding: 0.7rem 0.3rem 0;
  font-weight: 700;
  > * {
    padding: 0.05rem 0.8rem;
    border: var(--edge);
    border-radius: 1.25rem;
    background: #fffdf6;
    font-size: 1rem;
    white-space: nowrap;
  }
  > strong {
    background: var(--lemon);
  }
`;

/** The own team in the order of giving clues, with the one whose turn it is. */
function ClueGivers({ snapshot }: { snapshot: Snapshot }) {
  const { me, view } = snapshot;
  const members = view.teams.find((ids) => ids.includes(me.id));
  if (!members) return null;
  // Teams alternate, so only one of these can be in the own team.
  const current = view.next
    ? [view.next.performerId]
    : [view.turn?.performerId, view.follower];
  return (
    <Order>
      {text.play.takeTurns}
      <Members>
        {members.map((id) => (
          <li
            key={id}
            data-me={id === me.id}
            aria-current={current.includes(id) || undefined}
          >
            {nicknameOf(snapshot, id)}
            {id === me.id && ` (${text.play.you})`}
          </li>
        ))}
      </Members>
    </Order>
  );
}

/** What the turn that just ended earned. */
function LastTurn({ turn, round }: { turn: TurnView | null; round: number }) {
  if (!turn) return null;
  return (
    <News>
      {/* Taking back a mistaken tap may have put a name into the bowl again. */}
      {round > turn.round && (
        <strong>{text.result.roundOver(turn.round + 1)}</strong>
      )}
      <span>
        <TeamIcon team={turn.team} />{" "}
        {text.result.earned(text.teamNames[turn.team]!, turn.points)}
      </span>
    </News>
  );
}

type SituationProps = {
  snapshot: Snapshot;
  /** The color of a team, for everyone who has to do something now. */
  fill?: string;
  news?: ReactNode;
  art: ReactNode;
  title: string;
  children: ReactNode;
  band?: ReactNode;
  clock?: ReactNode;
  /** Leaves out the order, for a player who already knows it is their turn. */
  alone?: boolean;
};

function Situation({
  snapshot,
  fill = quiet,
  news,
  art,
  title,
  children,
  band,
  clock,
  alone = false,
}: SituationProps) {
  const { name, rule } = text.rounds[snapshot.view.round]!;
  return (
    <Frame title={name} hint={rule}>
      <Role style={{ background: fill }}>
        {news}
        <Inside>
          {art}
          <div>
            <h2 key={title} data-long={widthOf(title) > LONG}>
              {title}
            </h2>
            {children}
          </div>
        </Inside>
        {band}
      </Role>
      <Facts>
        {clock}
        <ScoreBar snapshot={snapshot} />
        {!alone && <ClueGivers snapshot={snapshot} />}
      </Facts>
    </Frame>
  );
}

type RunningProps = {
  snapshot: Snapshot;
  turn: TurnView;
  serverNow: () => number;
};

/** While someone else gives clues: shout, or be quiet. */
function Running({ snapshot, turn, serverNow }: RunningProps) {
  const { me, view } = snapshot;
  const seconds = useSecondsLeft(turn, serverNow);
  const team = view.teams.findIndex((ids) => ids.includes(me.id));
  const shared = {
    snapshot,
    clock: <Countdown turn={turn} seconds={seconds} />,
  };
  if (team === -1) {
    return (
      <Situation
        {...shared}
        art={<Scene $scene="bowl" />}
        title={text.play.youWatch}
      >
        <p>{text.play.nextGame}</p>
      </Situation>
    );
  }
  if (team === turn.team) {
    return (
      <Situation
        {...shared}
        fill={teamFills[team]}
        art={<Megaphone />}
        title={seconds > 0 ? text.play.shoutNow : text.play.timeUp}
      >
        <p>
          {nicknameOf(snapshot, turn.performerId)} {text.play.givesClues}
        </p>
      </Situation>
    );
  }
  return (
    <Situation
      {...shared}
      art={<Scene $scene="waiting" />}
      title={seconds > 0 ? text.play.quiet : text.play.timeUp}
      band={view.follower === me.id && <Band>{text.play.youAreNext}</Band>}
    >
      <p>{text.play.otherTeamGuesses(text.teamNames[turn.team]!)}</p>
    </Situation>
  );
}

type Props = { snapshot: Snapshot; send: Send; serverNow: () => number };

export function Waiting({ snapshot, send, serverNow }: Props) {
  const { me, view } = snapshot;
  const { next, turn } = view;
  if (!next) {
    return (
      turn && (
        <Running
          key={turn.id}
          snapshot={snapshot}
          turn={turn}
          serverNow={serverNow}
        />
      )
    );
  }
  const team = view.teams.findIndex((ids) => ids.includes(me.id));
  const name = nicknameOf(snapshot, next.performerId);
  const { secondsLeft } = next;
  const shared = {
    snapshot,
    news: <LastTurn turn={turn} round={view.round} />,
    band: turn?.performerId === me.id && (
      <Band $calm>{text.result.askHost}</Band>
    ),
  };
  if (next.performerId === me.id) {
    return (
      <Situation
        {...shared}
        fill={teamFills[team]}
        art={
          shared.band ? <SmallScene $scene="star" /> : <Scene $scene="star" />
        }
        title={
          secondsLeft === null
            ? text.play.yourTurnNow(name)
            : text.play.goOn(name)
        }
        alone
      >
        <p>
          {secondsLeft === null
            ? text.play.howToStart
            : text.play.goOnHint(secondsLeft)}
        </p>
        <StartTurn key={view.version} version={view.version} send={send} />
      </Situation>
    );
  }
  if (team === next.team) {
    return (
      <Situation
        {...shared}
        fill={teamFills[team]}
        art={<Scene $scene="bowl" />}
        title={text.play.getReady}
      >
        <p>
          {secondsLeft === null
            ? text.play.waitingForClues(name)
            : text.play.goOnSoon(name, secondsLeft)}
        </p>
      </Situation>
    );
  }
  if (team === -1) {
    return (
      <Situation
        {...shared}
        art={<Scene $scene="bowl" />}
        title={text.play.youWatch}
      >
        <p>{text.play.nextGame}</p>
      </Situation>
    );
  }
  return (
    <Situation
      {...shared}
      art={<Scene $scene="waiting" />}
      title={
        secondsLeft === null
          ? text.play.nextTeam(text.teamNames[next.team]!)
          : text.play.teamGoesOn(text.teamNames[next.team]!)
      }
    >
      <p>
        {secondsLeft === null
          ? text.play.waitingForStart(name)
          : text.play.goOnSoon(name, secondsLeft)}
      </p>
    </Situation>
  );
}
