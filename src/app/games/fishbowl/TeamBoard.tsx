import type { ReactNode } from "react";
import styled from "styled-components";
import { text } from "../../text.ts";
import { nicknameOf, type Snapshot } from "./participants.ts";
import { teamColors } from "./teams.ts";

const Board = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  margin-top: 1rem;
`;

/** Puts the stage between the teams, so that a TV shows all of it at once. */
const WideBoard = styled(Board)`
  > div {
    grid-column: 1 / -1;
  }

  @media (min-width: 56rem) {
    --score-size: 8rem;
    grid-template-columns: 1fr 1.7fr 1fr;

    > div {
      grid-column: 2;
      grid-row: 1;
    }
  }
`;

const Team = styled.section<{ $color: string; $playing: boolean }>`
  padding: 1rem;
  border: 1px solid ${({ $color, $playing }) => ($playing ? $color : "#52618a")};
  border-top: 0.4rem solid ${({ $color }) => $color};
  border-radius: 0.75rem;
  background-color: ${({ $playing }) => ($playing ? "#1f2f55" : "transparent")};
  overflow-wrap: anywhere;

  h2 {
    margin: 0;
    color: ${({ $color }) => $color};
    font-size: 1.25rem;
  }

  ul {
    margin: 0.5rem 0 0;
    padding: 0;
    list-style: none;
  }

  small {
    color: #c5cde3;
  }
`;

const Score = styled.div`
  font-size: var(--score-size, 4.5rem);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
`;

type Props = { snapshot: Snapshot; children?: ReactNode };

/** Both teams with their members and points, around the children if any. */
export function TeamBoard({ snapshot, children }: Props) {
  const { me, view } = snapshot;
  const current = view.next ?? (view.phase === "ACTIVE" ? view.turn : null);
  const Layout = children ? WideBoard : Board;
  return (
    <Layout>
      {children && <div>{children}</div>}
      {view.teams.map((members, team) => (
        <Team
          key={text.teamNames[team]}
          aria-label={`${text.play.score}: ${text.teamNames[team]}`}
          $color={teamColors[team]!}
          $playing={current?.team === team}
        >
          <h2>{text.teamNames[team]}</h2>
          <Score role="status">{view.scores[team]}</Score>
          <small>
            {text.play.byRound(view.roundScores.map((scores) => scores[team]!))}
          </small>
          <ul>
            {members.map((id) => (
              <li key={id}>
                {current?.performerId === id ? (
                  <strong>▸ {nicknameOf(snapshot, id)}</strong>
                ) : (
                  nicknameOf(snapshot, id)
                )}
                {id === me.id && ` (${text.play.you})`}
              </li>
            ))}
          </ul>
        </Team>
      ))}
    </Layout>
  );
}
