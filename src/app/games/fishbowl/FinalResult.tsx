import styled from "styled-components";
import { Card, Title } from "../../components/ui.tsx";
import { text } from "../../text.ts";
import type { Snapshot } from "./participants.ts";
import { TeamBoard } from "./TeamBoard.tsx";

const Names = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    padding: 0.25rem 0.75rem;
    border-radius: 1rem;
    background-color: #2b3d6b;
    overflow-wrap: anywhere;
  }
`;

export function FinalResult({ snapshot }: { snapshot: Snapshot }) {
  const { ranks, names } = snapshot.view;
  const winners = (ranks ?? []).flatMap((rank, team) =>
    rank === 1 ? [text.teamNames[team]!] : []
  );
  return (
    <>
      <Title>
        {winners.length === 1
          ? text.result.wins(winners[0]!)
          : text.result.tie}
      </Title>
      <TeamBoard snapshot={snapshot} />
      <Card style={{ margin: "1rem 0" }}>
        <h2>{text.result.names}</h2>
        <Names>{names?.map((name) => <li key={name}>{name}</li>)}</Names>
      </Card>
    </>
  );
}
