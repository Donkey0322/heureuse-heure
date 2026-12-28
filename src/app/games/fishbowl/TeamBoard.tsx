import styled, { keyframes } from "styled-components";

import type { Snapshot } from "./participants.ts";
import type { View } from "@/modules/games/fishbowl/view.ts";
import type { ReactNode } from "react";

import { Art } from "@/app/components/Scenes.tsx";
import { text } from "@/app/text.ts";

import { nicknameOf } from "./participants.ts";
import { Sticker } from "./Sticker.tsx";
import { teamColors, teamFills, teamIcons } from "./teams.ts";

const Board = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
  margin-top: 1rem;
`;

const arrive = keyframes`
  from { opacity: 0; transform: translateX(var(--from)); }
`;

const drop = keyframes`
  0% { opacity: 0; transform: translateY(-2rem) rotate(-28deg); }
  70% { transform: translateY(.25rem) rotate(-6deg); }
`;

const Crown = styled.svg`
  position: absolute;
  top: -0.95rem;
  left: 0.65rem;
  width: min(20%, 3.5rem);
  transform: rotate(-14deg);
  animation: ${drop} 0.5s 0.45s backwards;
`;

const FinalBoard = styled(Board)`
  align-items: start;
  margin-top: 0.6rem;
  gap: 0.75rem;
  --score-size: 3.3rem;
  > div {
    grid-column: 1 / -1;
    margin: -0.5rem auto 0;
    width: min(35vw, 10rem);
  }
  section {
    --from: -6%;
    position: relative;
    padding: 0.5rem;
    background: color-mix(in srgb, var(--team) 78%, white);
    animation: ${arrive} 0.4s ease-out;
  }
  section:last-child {
    --from: 6%;
  }
  section h2 {
    margin: 0;
    padding: 0.2rem 0 0;
    background: none;
    border: 0;
  }
  details {
    grid-column: 1 / -1;
  }
  summary {
    font-size: 0.88rem;
    padding: 0.22rem 0;
  }

  @media (min-width: 52em) {
    max-width: 61rem;
    margin: 0.75rem auto 0;
    grid-template-columns: 1fr 26% 1fr;
    align-items: center;
    --score-size: 4.6rem;
    > div {
      grid-column: 2;
      grid-row: 1;
      width: 100%;
      margin: -6% auto;
    }
    section {
      display: grid;
      grid-template-columns: 1fr 1fr;
      align-items: center;
      padding: 0.45rem 1rem 0.2rem;
    }
    section h2 {
      font-size: min(10cqw, 1.7rem);
    }
    section [role="status"] {
      font-size: min(25cqw, var(--score-size));
    }
  }
`;

const Breakdown = styled.div`
  grid-column: 1 / -1;
  display: flex;
  justify-content: space-evenly;
  border-radius: 1rem;
  padding: 0.15rem 0;
  margin-top: 0.15rem;
  b {
    margin-inline-start: 0.15em;
  }
  font-size: min(8.5cqw, 1.1rem);
  font-weight: 700;
  background: #fff9ed;
  white-space: nowrap;
  @container (max-width: 10rem) {
    span {
      display: grid;
    }
  }
`;

/** Puts the stage between the teams, so that a TV shows all of it at once. */
const WideBoard = styled(Board)`
  > div {
    grid-column: 1 / -1;
  }

  @media (min-width: 56rem) {
    --score-size: 5.4rem;
    align-items: center;
    gap: 1.5rem;
    grid-template-columns: 1fr 3.1fr 1fr;
    margin-top: 4rem;

    > div {
      grid-column: 2;
      grid-row: 1;
    }
    > [data-playing="true"] {
      scale: 1.1;
    }
  }
`;

const corner = "1.3rem";

export const Team = styled.section<{ $color: string; $playing: boolean }>`
  --team: ${({ $color }) => $color};
  position: relative;
  padding: 0.75rem;
  text-align: center;
  container-type: inline-size;
  border: var(--edge);
  border-radius: ${corner};
  background: #fffdf6;
  box-shadow: var(--lift);
  outline: ${({ $playing }) => ($playing ? ".24rem solid #ffbd26" : "none")};
  outline-offset: 0.1rem;
  overflow-wrap: anywhere;

  h2 {
    margin: -0.75rem -0.75rem 0.35rem;
    padding: 0.45rem 0.1rem;
    border-bottom: var(--edge);
    /* The curve inside the edge, or the fill would cover part of the edge. */
    border-radius: calc(${corner} - var(--edge-width))
      calc(${corner} - var(--edge-width)) 0 0;
    background: var(--team);
    font-size: clamp(1.1rem, 12cqw, 2rem);
  }

  ul {
    margin: 0.5rem 0 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    justify-content: center;
    gap: 0.3em;
    white-space: nowrap;
  }

  li > :first-child {
    overflow: hidden;
    text-overflow: ellipsis;
  }
`;

/** One line, however many points there are, so that both cards line up. */
const ByRound = styled.small<{ $characters: number }>`
  display: block;
  margin: 0 -0.5rem;
  color: #63475d;
  white-space: nowrap;
  font-size: min(0.83rem, calc(205cqw / ${({ $characters }) => $characters}));
`;

export const Score = styled.div`
  white-space: nowrap;
  font-size: min(49cqw, var(--score-size, 6rem));
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
`;

/** Above the corner, so that it covers neither the team nor its points. */
const Earned = styled(Sticker)`
  top: -4.9rem;
  right: 0.3rem;
  font-size: 2.2rem;
  @media (max-width: 56rem) {
    top: -2.2rem;
    right: -0.5rem;
    width: 3.6rem;
    font-size: 1.4rem;
  }
`;

const Rounds = styled.div`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.35rem;
  margin: 0.4rem 0 0.2rem;
  font-size: min(1.25rem, 13cqw);
  font-weight: 700;
  line-height: 1.3;
  small {
    display: block;
    color: #76596e;
    font-size: 0.72em;
    font-weight: 600;
  }
  b {
    display: block;
    padding: 0.1em 0;
    border: 2px solid transparent;
    border-radius: 0.6rem;
    background: #f7efdf;
  }
  [aria-current] b {
    background: none;
    border-color: #baa7a3;
  }
`;

/** What one team earned in each round, for a screen seen from afar. */
const RoundTable = ({ view, team }: { view: View; team: number }) => (
  <Rounds>
    {view.roundScores.map((scores, round) => (
      <div key={round} aria-current={round === view.round || undefined}>
        <small>{text.result.roundLabel(round + 1)}</small>
        {/* Nobody has points in a round that has yet to be played. */}
        <b>{scores.some((points) => points > 0) ? scores[team] : "–"}</b>
      </div>
    ))}
  </Rounds>
);

type Props = {
  snapshot: Snapshot;
  /** On the big screen. They name the clue giver, so no list has to. */
  children?: ReactNode;
};

/** Both teams with their members and points, around the children if any. */
export function TeamBoard({ snapshot, children }: Props) {
  const { me, view } = snapshot;
  const current = view.next ?? (view.phase === "ACTIVE" ? view.turn : null);
  const byRound = view.teams.map((_, team) =>
    text.play.byRound(view.roundScores.map((scores) => scores[team]!))
  );
  const final = view.phase === "FINISHED";
  const Layout = final ? FinalBoard : children ? WideBoard : Board;
  return (
    <Layout>
      {final && <Art $scene="trophy" />}
      {children && <div>{children}</div>}
      {view.teams.map((members, team) => {
        const roster = (
          <ul>
            {members.map((id) => (
              <li key={id}>
                {current?.performerId === id ? (
                  <strong>▸ {nicknameOf(snapshot, id)}</strong>
                ) : (
                  <span>{nicknameOf(snapshot, id)}</span>
                )}
                {id === me.id && <span>({text.play.you})</span>}
              </li>
            ))}
          </ul>
        );
        // Between turns, the big screen has a card for the next player.
        const playing = current?.team === team && !(children && view.next);
        const earned = children && playing ? view.turn!.points : 0;
        return (
          <Team
            key={text.teamNames[team]}
            aria-label={`${text.play.score}: ${text.teamNames[team]}`}
            $color={teamFills[team]!}
            $playing={playing}
            data-playing={playing}
          >
            {earned > 0 && <Earned key={earned}>+{earned}</Earned>}
            {final && view.ranks?.[team] === 1 && (
              <Crown aria-hidden="true" viewBox="0 0 60 42">
                <path
                  d="M10 38 4 11 19 21 30 4 41 21 56 11 50 38Z"
                  fill="var(--lemon)"
                  stroke="currentColor"
                  strokeWidth="4"
                  strokeLinejoin="round"
                />
              </Crown>
            )}
            <h2>
              <span aria-hidden="true">{teamIcons[team]}</span>{" "}
              {text.teamNames[team]}
            </h2>
            <Score
              role="status"
              style={
                children && playing ? { color: teamColors[team] } : undefined
              }
            >
              {view.scores[team]}
            </Score>
            {final ? (
              <Breakdown>
                {view.roundScores.map((points, round) => (
                  <span key={round}>
                    {text.result.roundLabel(round + 1)} <b>{points[team]}</b>
                  </span>
                ))}
              </Breakdown>
            ) : children ? (
              <RoundTable view={view} team={team} />
            ) : (
              <ByRound
                $characters={Math.max(...byRound.map((line) => line.length))}
              >
                {byRound[team]}
              </ByRound>
            )}
            {final ? (
              <details>
                <summary>{text.result.roster}</summary>
                {roster}
              </details>
            ) : (
              !children && roster
            )}
          </Team>
        );
      })}
    </Layout>
  );
}
