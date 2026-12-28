import styled from "styled-components";

import type { Snapshot } from "./participants.ts";
import type { View } from "@/modules/games/fishbowl/view.ts";
import type { ReactNode } from "react";

import { text } from "@/app/text.ts";

import { Sticker } from "./Sticker.tsx";
import { teamColors, teamFills, teamIcons } from "./teams.ts";

const Board = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
  margin-top: 1rem;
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

type Props = { snapshot: Snapshot; children: ReactNode };

/** Both teams with their points on the big screen, around what goes on. */
export function TeamBoard({ snapshot: { view }, children }: Props) {
  const current = view.phase === "ACTIVE" ? view.turn : null;
  return (
    <WideBoard>
      <div>{children}</div>
      {view.teams.map((_, team) => {
        const playing = current?.team === team;
        const earned = playing ? current.points : 0;
        return (
          <Team
            key={text.teamNames[team]}
            aria-label={`${text.play.score}: ${text.teamNames[team]}`}
            $color={teamFills[team]!}
            $playing={playing}
            data-playing={playing}
          >
            {earned > 0 && <Earned key={earned}>+{earned}</Earned>}
            <h2>
              <span aria-hidden="true">{teamIcons[team]}</span>{" "}
              {text.teamNames[team]}
            </h2>
            <Score
              role="status"
              style={playing ? { color: teamColors[team] } : undefined}
            >
              {view.scores[team]}
            </Score>
            <RoundTable view={view} team={team} />
          </Team>
        );
      })}
    </WideBoard>
  );
}
