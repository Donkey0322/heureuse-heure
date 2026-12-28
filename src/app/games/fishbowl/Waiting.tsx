import styled, { keyframes } from "styled-components";

import type { Snapshot } from "./participants.ts";
import type { Send } from "@/app/lib/useAction.ts";
import type { TurnView } from "@/modules/games/fishbowl/view.ts";
import type { ReactNode } from "react";

import { widthOf } from "@/utils/text.ts";

import { Art } from "@/app/components/Scenes.tsx";
import { text } from "@/app/text.ts";

import { bounce } from "./bounce.ts";
import { StartTurn } from "./ClueGiver.tsx";
import { nicknameOf } from "./participants.ts";
import { Countdown, sideways, Top } from "./PhoneTurn.tsx";
import { teamFills, teamIcons } from "./teams.ts";
import { useSecondsLeft } from "./useSecondsLeft.ts";

/** The phone of everyone who is not giving clues at the moment. */

const Layout = styled.section`
  --digits: 2.75rem;
  display: flex;
  flex-direction: column;
  gap: clamp(0.6rem, 1.7svh, 0.9rem);
  max-width: 30rem;
  /* What the padding of the page leaves. */
  min-height: calc(100svh - clamp(1rem, 3vh, 3rem) - 1.5rem);
  margin: 0 auto;
  @media ${sideways} {
    display: grid;
    grid-template: auto minmax(0, 1fr) / minmax(0, 1fr) 19rem;
    gap: 0.6rem 1.5rem;
    max-width: 56rem;
  }
`;

const quiet = "#ece1f7";
/** Wider than this, a title would take three lines. */
const LONG = 16;

/** Its color alone tells whose turn it is: a team's own, or a quiet one. */
const Role = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  border: var(--edge);
  border-radius: 1.75rem;
  box-shadow: 0 0.35rem var(--ink);
  text-align: center;
  overflow: hidden;
`;

const Inside = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.7rem 1rem 1.1rem;
  h2 {
    margin: 0;
    font-size: 2.5rem;
    line-height: 1.05;
    text-wrap: balance;
    animation: ${bounce} 0.5s ease-out;
  }
  /* A long nickname. */
  h2[data-long="true"] {
    font-size: 1.6rem;
  }
  && p {
    margin: 0.5rem 0 0;
    font-size: 1.25rem;
    font-weight: 600;
    line-height: 1.25;
    text-wrap: balance;
  }
  button {
    margin-top: 1.1rem;
    font-size: 1.75rem;
  }
  > :last-child {
    width: 100%;
  }
  @media (max-height: 42rem) {
    gap: 0.2rem;
    padding-bottom: 0.9rem;
    h2 {
      font-size: 2.1rem;
    }
    && p {
      margin-top: 0.3rem;
      font-size: 1.1rem;
    }
    button {
      min-height: 4rem;
      margin-top: 0.7rem;
      font-size: 1.6rem;
    }
  }
  @media ${sideways} {
    flex-direction: row;
    padding: 0.5rem 1.25rem;
    gap: 1rem;
    h2 {
      font-size: 2rem;
    }
    && p {
      font-size: 1.1rem;
    }
    button {
      min-height: 3.5rem;
      margin-top: 0.7rem;
      font-size: 1.4rem;
    }
  }
`;

const Scene = styled(Art)`
  flex: none;
  width: min(13rem, 23svh);
  @media (max-height: 42rem) {
    width: 19svh;
  }
  /* The picture has room around it, which the text can use. */
  margin-bottom: -0.4rem;
  @media ${sideways} {
    width: min(11rem, 38svh);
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

const Heading = styled(Top)`
  /* Clear of the way home, which stands in this corner. */
  @media ${sideways} {
    min-height: 2.3rem;
    padding-left: 3.6rem;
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

/** Something for this player alone. */
const Band = styled.div<{ $calm?: boolean }>`
  padding: 0.7rem 1rem;
  border-top: var(--edge);
  background: ${({ $calm }) => ($calm ? "#fffdf6" : "var(--lemon)")};
  font-size: ${({ $calm }) => ($calm ? "1.05rem" : "1.4rem")};
  font-weight: ${({ $calm }) => ($calm ? 600 : 700)};
  line-height: 1.25;
  text-wrap: balance;
`;

/** Everything below the card. It stands beside the card on a phone's side. */
const Facts = styled.div`
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0.9rem;
  /* Clear of the shadow of the card. */
  padding-top: 0.2rem;
`;

const Scores = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  border: var(--edge);
  border-radius: 1.4rem;
  background: #fffdf6;
  box-shadow: 0 0.3rem var(--ink);
  section {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    padding: 0.2rem 0.75rem 0.25rem;
    font-weight: 700;
    line-height: 1.15;
    white-space: nowrap;
  }
  section + section {
    border-left: 3px solid #e6d9cc;
  }
  small {
    display: block;
    font-size: 0.8rem;
    font-weight: 600;
  }
  [role="status"] {
    margin-left: auto;
    font-size: 2.4rem;
    font-variant-numeric: tabular-nums;
    line-height: 1.1;
  }
  @media (max-width: 22rem), ${sideways} {
    section {
      gap: 0.3rem;
      padding-inline: 0.5rem;
      font-size: 1rem;
    }
    [role="status"] {
      font-size: 1.9rem;
    }
  }
`;

const Badge = styled.span`
  flex: none;
  display: grid;
  place-items: center;
  width: 2.1rem;
  aspect-ratio: 1;
  border: var(--edge);
  border-radius: 50%;
  font-size: 1.05rem;
  line-height: 1;
  @media (max-width: 22rem), ${sideways} {
    width: 1.75rem;
    font-size: 0.85rem;
  }
`;

const Order = styled.div`
  text-align: center;
  color: #63475d;
  font-size: 0.95rem;
  font-weight: 600;
  ul {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.45rem;
    margin: 0.4rem 0 0;
    padding: 0;
    list-style: none;
  }
  li {
    max-width: 100%;
    padding: 0.15rem 0.75rem;
    border: 2.5px solid #a08d98;
    border-radius: 0.9rem;
    background: #fffdf6;
    color: var(--ink);
    font-size: 1.05rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  [data-me="true"],
  [aria-current] {
    border-color: var(--ink);
    font-weight: 700;
  }
  [aria-current] {
    background: var(--lemon);
  }
`;

function ScoreBar({ snapshot: { me, view } }: { snapshot: Snapshot }) {
  return (
    <Scores>
      {view.teams.map((members, team) => (
        <section
          key={team}
          aria-label={`${text.play.score}: ${text.teamNames[team]}`}
        >
          <Badge aria-hidden="true" style={{ background: teamFills[team] }}>
            {teamIcons[team]}
          </Badge>
          <div>
            {text.teamNames[team]}
            {members.includes(me.id) && <small>{text.play.yourTeam}</small>}
          </div>
          <div role="status">{view.scores[team]}</div>
        </section>
      ))}
    </Scores>
  );
}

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
      <ul>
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
      </ul>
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
        <span aria-hidden="true">{teamIcons[turn.team]}</span>{" "}
        {text.result.earned(text.teamNames[turn.team]!, turn.points)}
      </span>
    </News>
  );
}

type FrameProps = {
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

function Frame({
  snapshot,
  fill = quiet,
  news,
  art,
  title,
  children,
  band,
  clock,
  alone = false,
}: FrameProps) {
  const { name, rule } = text.rounds[snapshot.view.round]!;
  return (
    <Layout>
      <Heading>
        <h1>{name}</h1>
        <p>{rule}</p>
      </Heading>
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
    </Layout>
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
      <Frame
        {...shared}
        art={<Scene $scene="bowl" />}
        title={text.play.youWatch}
      >
        <p>{text.play.nextGame}</p>
      </Frame>
    );
  }
  if (team === turn.team) {
    return (
      <Frame
        {...shared}
        fill={teamFills[team]}
        art={<Megaphone />}
        title={seconds > 0 ? text.play.shoutNow : text.play.timeUp}
      >
        <p>
          {nicknameOf(snapshot, turn.performerId)} {text.play.givesClues}
        </p>
      </Frame>
    );
  }
  return (
    <Frame
      {...shared}
      art={<Scene $scene="waiting" />}
      title={seconds > 0 ? text.play.quiet : text.play.timeUp}
      band={view.follower === me.id && <Band>{text.play.youAreNext}</Band>}
    >
      <p>{text.play.otherTeamGuesses(text.teamNames[turn.team]!)}</p>
    </Frame>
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
  const shared = {
    snapshot,
    news: <LastTurn turn={turn} round={view.round} />,
  };
  if (next.performerId === me.id) {
    return (
      <Frame
        {...shared}
        fill={teamFills[team]}
        art={<Scene $scene="star" />}
        title={text.play.yourTurnNow(name)}
        alone
      >
        <p>{text.play.howToStart}</p>
        <StartTurn key={view.version} version={view.version} send={send} />
      </Frame>
    );
  }
  if (team === next.team) {
    return (
      <Frame
        {...shared}
        fill={teamFills[team]}
        art={<Scene $scene="bowl" />}
        title={text.play.getReady}
      >
        <p>{text.play.waitingForClues(name)}</p>
      </Frame>
    );
  }
  if (team === -1) {
    return (
      <Frame
        {...shared}
        art={<Scene $scene="bowl" />}
        title={text.play.youWatch}
      >
        <p>{text.play.nextGame}</p>
      </Frame>
    );
  }
  return (
    <Frame
      {...shared}
      art={<Scene $scene="waiting" />}
      title={text.play.nextTeam(text.teamNames[next.team]!)}
      band={
        turn?.performerId === me.id && <Band $calm>{text.result.askHost}</Band>
      }
    >
      <p>{text.play.waitingForStart(name)}</p>
    </Frame>
  );
}
