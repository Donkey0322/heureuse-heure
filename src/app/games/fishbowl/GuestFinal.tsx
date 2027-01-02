import styled from "styled-components";

import type { Snapshot } from "./participants.ts";

import { text } from "@/app/text.ts";

import { AllNames } from "./AllNames.tsx";
import { Confetti } from "./Confetti.tsx";
import { nicknameOf, winnersOf } from "./participants.ts";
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
import { teamFills } from "./teams.ts";

/** The end of a match on a phone, told from where its owner stands. */

const Shining = styled(Role)<{ $shines: boolean }>`
  background-image: ${({ $shines }) =>
    $shines
      ? "repeating-conic-gradient(from 4.5deg at 50% 42%, #ffffff52 0 9deg, transparent 0 18deg)"
      : "none"};
`;

/** The picture takes the height that everything else leaves. */
const Large = styled(Inside)<{ $rest: number }>`
  h2 {
    font-size: 3.2rem;
    @media (max-height: 48rem) {
      font-size: 2.6rem;
    }
  }
  @media (orientation: portrait) {
    && ${Scene} {
      width: clamp(3.5rem, 100svh - ${({ $rest }) => $rest}rem, 13rem);
    }
    @media (max-height: 40rem) {
      && ${Scene} {
        width: clamp(3.5rem, 100svh - ${({ $rest }) => $rest - 4}rem, 13rem);
      }
    }
  }
`;

const Team = styled(Members)`
  margin-top: 0.8rem;
  /* The shared screen names the winners too. */
  @media (max-height: 40rem) {
    display: none;
  }
  li {
    border: var(--edge);
    font-weight: 700;
  }
`;

const Names = styled.div`
  > button {
    width: 100%;
    min-height: 3.1rem;
    border-radius: 1.25rem;
    box-shadow: 0 0.3rem var(--ink);
    font-size: 1.2rem;
  }
`;

const Next = styled.p`
  && {
    margin: 0.2rem 0 0;
  }
  text-align: center;
  font-size: 1rem;
  font-weight: 600;
  @media (max-height: 37rem) {
    display: none;
  }
`;

/** What the result means for the team with this index, or for a watcher. */
function outcomeOf({ view }: Snapshot, winners: number[], own: number) {
  const { result, teamNames } = text;
  const first = teamNames[winners[0]!]!;
  if (own === -1) {
    return {
      title: winners.length > 1 ? result.tie : result.wins(first),
      line: text.play.nextGame,
      fill: quiet,
      scene: "trophy" as const,
    };
  }
  if (winners.length > 1) {
    return {
      title: result.tie,
      line: result.everybodyWins,
      fill: "var(--lemon)",
      scene: "trophy" as const,
    };
  }
  if (winners[0] === own) {
    return {
      title: result.youWin,
      line: result.wellPlayed(first),
      fill: teamFills[own]!,
      scene: "trophy" as const,
    };
  }
  return {
    title: result.goodGame,
    line: result.winsBy(first, view.scores[winners[0]!]! - view.scores[own]!),
    fill: quiet,
    scene: "star" as const,
  };
}

export function GuestFinal({ snapshot }: { snapshot: Snapshot }) {
  const { me, view } = snapshot;
  const winners = winnersOf(snapshot);
  const own = view.teams.findIndex((ids) => ids.includes(me.id));
  const { title, line, fill, scene } = outcomeOf(snapshot, winners, own);
  const happy = winners.includes(own);
  const band = view.turn?.performerId === me.id;
  return (
    <Frame title={text.result.final}>
      {happy && <Confetti />}
      <Shining $shines={happy} style={{ backgroundColor: fill }}>
        <Large $rest={band ? 39 : 35}>
          <Scene $scene={scene} />
          <div>
            <h2>{title}</h2>
            <p>{line}</p>
            {own !== -1 && (
              <Team>
                {view.teams[own]!.map((id) => (
                  <li key={id}>
                    {nicknameOf(snapshot, id)}
                    {id === me.id && ` (${text.play.you})`}
                  </li>
                ))}
              </Team>
            )}
          </div>
        </Large>
        {band && <Band $calm>{text.result.askHost}</Band>}
      </Shining>
      <Facts>
        <ScoreBar snapshot={snapshot} winners={winners} />
        {view.names && (
          <Names>
            <AllNames
              names={view.names}
              own={view.ownSubmissions.map((each) => each.text)}
            />
          </Names>
        )}
        <Next>{text.result.guestWaiting}</Next>
      </Facts>
    </Frame>
  );
}
