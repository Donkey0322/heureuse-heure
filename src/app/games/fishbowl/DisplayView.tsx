import { Card, Columns, Title } from "../../components/ui.tsx";
import { JoinCard } from "../../components/JoinCard.tsx";
import { text } from "../../text.ts";
import { guestsOf, nicknameOf, type Snapshot } from "./participants.ts";
import {
  FinalResult,
  Scene,
  Scoreboard,
  Timer,
  TurnHeading,
  TurnResult,
} from "./TurnParts.tsx";

type Props = { snapshot: Snapshot; serverNow: () => number };

/** What the whole room may see. The server sends it nothing more. */
export function DisplayView({ snapshot, serverNow }: Props) {
  const { view } = snapshot;
  const turn = view.turns.at(-1);

  if (view.phase === "LOBBY") {
    const guests = guestsOf(snapshot);
    return (
      <>
        <Title>Fishbowl</Title>
        <Columns>
          <JoinCard pin={snapshot.pin} />
          <Card>
            <h2>{text.lobby.joined(guests.length)}</h2>
            <p>{guests.map(({ nickname }) => nickname).join(", ")}</p>
          </Card>
        </Columns>
      </>
    );
  }
  if (view.phase === "FINISHED") {
    return (
      <>
        <FinalResult snapshot={snapshot} />
        <Columns>
          <Scoreboard snapshot={snapshot} />
        </Columns>
      </>
    );
  }
  if (!turn) {
    return (
      <>
        <Title>
          {view.phase === "COLLECTING"
            ? text.collecting.title
            : text.play.ready}
        </Title>
        <Columns>
          {view.teams.map((team, index) => (
            <Card key={text.teamNames[index]}>
              <h2>{text.teamNames[index]}</h2>
              {team.map((id) => (
                <div key={id}>
                  {nicknameOf(snapshot, id)}:{" "}
                  {text.collecting.sent(view.submissionCounts[id] ?? 0)}
                </div>
              ))}
            </Card>
          ))}
        </Columns>
      </>
    );
  }
  return (
    <>
      <TurnHeading snapshot={snapshot} />
      <Columns key={turn.id}>
        {view.phase === "ACTIVE" && (
          <>
            <Timer turn={turn} serverNow={serverNow} />
            <Card aria-label={text.play.scene}>
              <Scene turn={turn} />
            </Card>
          </>
        )}
        {view.phase === "REVIEW" && (
          <Card>
            <TurnResult turn={turn} />
          </Card>
        )}
        <Scoreboard snapshot={snapshot} />
      </Columns>
    </>
  );
}
