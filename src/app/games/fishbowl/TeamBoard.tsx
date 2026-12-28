import type { ReactNode } from "react";
import styled from "styled-components";
import { text } from "../../text.ts";
import { nicknameOf, type Snapshot } from "./participants.ts";
import { teamFills, teamIcons } from "./teams.ts";

const Board = styled.div`
  &[data-final="true"] {
    --score-size: 3.3rem;
    section { padding-bottom: .45rem; }
    summary { font-size: .85rem; }
    @media (min-width: 52em) {
      --score-size: 7rem;
      section {
        display: grid;
        grid-template-columns: 1fr 1fr;
        align-items: center;
        padding: .45rem;
      }
      h2 { margin: 0; border: none; border-radius: .7rem; padding-block: .9rem; font-size: 2.2rem; }
      details[open] { grid-column: 1 / -1; }
    }
  }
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
    --score-size: min(9rem, 11vw);
    --clock-size: min(12rem, 15vw);
    margin-top: 2rem;
    align-items: center;
    grid-template-columns: 1fr 1.36fr 1fr;

    > div {
      grid-column: 2;
      grid-row: 1;
    }
  }
`;

const corner = "1.3rem";

const Team = styled.section<{ $color: string; $playing: boolean }>`
  padding: .75rem;
  text-align: center;
  container-type: inline-size;
  border: var(--edge);
  border-radius: ${corner};
  background: #fffdf6;
  box-shadow: var(--lift);
  outline: ${({ $playing }) => $playing ? ".24rem solid #ffbd26" : "none"};
  outline-offset: .1rem;
  overflow-wrap: anywhere;

  h2 {
    margin: -.75rem -.75rem .35rem;
    padding: .45rem .1rem;
    border-bottom: var(--edge);
    /* The curve inside the edge, or the fill would cover part of the edge. */
    border-radius: calc(${corner} - var(--edge-width)) calc(${corner} - var(--edge-width)) 0 0;
    background: ${({ $color }) => $color};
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
    gap: .3em;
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
  margin: 0 -.5rem;
  color: #63475d;
  white-space: nowrap;
  font-size: min(.83rem, calc(205cqw / ${({ $characters }) => $characters}));
`;

const Score = styled.div`
  white-space: nowrap;
  font-size: min(49cqw, var(--score-size, 6rem));
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
`;

type Props = { snapshot: Snapshot; children?: ReactNode };

/** Both teams with their members and points, around the children if any. */
export function TeamBoard({ snapshot, children }: Props) {
  const { me, view } = snapshot;
  const current = view.next ?? (view.phase === "ACTIVE" ? view.turn : null);
  const byRound = view.teams.map((_, team) =>
    text.play.byRound(view.roundScores.map((scores) => scores[team]!))
  );
  const Layout = children ? WideBoard : Board;
  return (
    <Layout data-final={view.phase === "FINISHED"}>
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
        return (
          <Team
            key={text.teamNames[team]}
            aria-label={`${text.play.score}: ${text.teamNames[team]}`}
            $color={teamFills[team]!}
            $playing={current?.team === team}
          >
            <h2>
              <span aria-hidden="true">{teamIcons[team]}</span>{" "}
              {text.teamNames[team]}
            </h2>
            <Score role="status">{view.scores[team]}</Score>
            <ByRound $characters={Math.max(...byRound.map((line) => line.length))}>
              {byRound[team]}
            </ByRound>
            {view.phase === "FINISHED" ? (
              <details>
                <summary>{text.result.roster}</summary>
                {roster}
              </details>
            ) : roster}
          </Team>
        );
      })}
    </Layout>
  );
}
