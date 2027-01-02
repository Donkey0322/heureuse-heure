import styled from "styled-components";

import type { Snapshot } from "./participants.ts";
import type { View } from "@/modules/games/fishbowl/view.ts";
import type { ReactNode } from "react";

import { Art } from "@/app/components/Scenes.tsx";
import { text } from "@/app/text.ts";

import { bounceInside } from "./bounce.ts";
import { Crown } from "./Crown.tsx";
import { sideways, Top } from "./PhoneTurn.tsx";
import { TeamIcon } from "./TeamIcon.tsx";
import { teamFills } from "./teams.ts";

/** The parts of a phone's page that says one thing at a glance. */

/** On its side, a small phone has little width for the card either. */
export const narrow = `${sideways} and (max-width: 45rem)`;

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
  @media ${narrow} {
    grid-template-columns: minmax(0, 1fr) 17rem;
    column-gap: 1rem;
  }
`;

/** For everyone who has nothing to do. */
export const quiet = "#ece1f7";

/** Its color alone tells whose turn it is: a team's own, or a quiet one. */
export const Role = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  border: var(--edge);
  border-radius: 1.75rem;
  box-shadow: 0 0.35rem var(--ink);
  text-align: center;
  overflow: hidden;
  /* Leaves room for a band on a small phone. */
  &:has(> ${() => Band}) ${() => Scene} {
    @media (max-height: 37rem) and (orientation: portrait) {
      width: 11svh;
    }
  }
`;

export const Inside = styled.div`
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
    animation: ${bounceInside} 0.5s ease-out;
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
  @media ${narrow} {
    padding: 0.3rem 0.75rem;
    gap: 0.5rem;
    && h2 {
      font-size: 1.5rem;
    }
    && p {
      font-size: 1rem;
    }
    button {
      min-height: 3rem;
      margin-top: 0.4rem;
      font-size: 1.2rem;
    }
    /* The button needs the room more than the picture does. */
    &:has(button) ${() => Scene} {
      display: none;
    }
  }
`;

export const Scene = styled(Art)`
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
  @media ${narrow} {
    width: 24svh;
  }
`;

const Heading = styled(Top)`
  h1[data-long="true"] {
    padding: 0.1rem 0.75rem;
    font-size: 1.05rem;
    @media (max-width: 23rem) {
      max-width: calc(100% - 3.4rem);
      margin-right: 0;
    }
  }
  /* Clear of the way home, which stands in this corner. */
  @media ${sideways} {
    min-height: 2.3rem;
    padding-left: 3.6rem;
  }
`;

/** Something for this player alone. */
export const Band = styled.div<{ $calm?: boolean }>`
  padding: 0.7rem 1rem;
  border-top: var(--edge);
  background: ${({ $calm }) => ($calm ? "#fffdf6" : "var(--lemon)")};
  font-size: ${({ $calm }) => ($calm ? "1.05rem" : "1.4rem")};
  font-weight: ${({ $calm }) => ($calm ? 600 : 700)};
  line-height: 1.25;
  text-wrap: balance;
  @media ${sideways} {
    padding-block: 0.3rem;
  }
`;

/** Everything below the card. It stands beside the card on a phone's side. */
export const Facts = styled.div`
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
    position: relative;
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
    font-size: 2.2rem;
    font-variant-numeric: tabular-nums;
    line-height: 1.1;
  }
  /* Three digits. */
  [data-long="true"] {
    font-size: 1.75rem;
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

const Crowned = styled(Crown)`
  && {
    top: -1.6rem;
    left: 0.3rem;
    width: 2.5rem;
  }
`;

const Rounds = styled.div`
  grid-column: 1 / -1;
  padding: 0.3rem 0.75rem 0.45rem;
  border-top: 3px solid #e6d9cc;
  > div {
    display: grid;
    grid-template-columns: 3.2rem 1fr 3.2rem;
    align-items: center;
    padding: 0.1rem 0;
    font-size: 1.02rem;
    font-weight: 600;
    text-align: center;
  }
  b {
    border: 2.5px solid transparent;
    border-radius: 0.7rem;
    font-size: 1.15rem;
    font-variant-numeric: tabular-nums;
    line-height: 1.2;
  }
`;

/** Each round by its name, with the better team in its color. */
function ByRound({ view }: { view: View }) {
  return (
    <Rounds>
      {view.roundScores.map((points, round) => {
        const [left, right] = points.map((own, team) => (
          <b
            key={team}
            aria-label={`${text.teamNames[team]}: ${own}`}
            style={
              own > points[1 - team]!
                ? { background: teamFills[team], borderColor: "var(--ink)" }
                : undefined
            }
          >
            {own}
          </b>
        ));
        return (
          <div key={round}>
            {left}
            {text.rounds[round]!.name}
            {right}
          </div>
        );
      })}
    </Rounds>
  );
}

/** The members of a team, one beside the other. */
export const Members = styled.ul`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.45rem;
  margin: 0.4rem 0 0;
  padding: 0;
  list-style: none;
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

type ScoreBarProps = {
  snapshot: Snapshot;
  /** After the match, with what every round has brought. */
  winners?: number[];
};

export function ScoreBar({ snapshot: { me, view }, winners }: ScoreBarProps) {
  return (
    <Scores>
      {view.teams.map((members, team) => (
        <section
          key={team}
          aria-label={`${text.play.score}: ${text.teamNames[team]}`}
        >
          {winners?.includes(team) && <Crowned />}
          <Badge aria-hidden="true" style={{ background: teamFills[team] }}>
            <TeamIcon team={team} />
          </Badge>
          <div>
            {text.teamNames[team]}
            {members.includes(me.id) && <small>{text.play.yourTeam}</small>}
          </div>
          <div role="status" data-long={view.scores[team]! > 99}>
            {view.scores[team]}
          </div>
        </section>
      ))}
      {winners && <ByRound view={view} />}
    </Scores>
  );
}

type FrameProps = {
  title: ReactNode;
  /** The color behind the title. */
  fill?: string;
  hint?: string;
  children: ReactNode;
};

/** One large card, and what else is good to know below or beside it. */
export const Frame = ({ title, fill, hint, children }: FrameProps) => (
  <Layout>
    <Heading>
      <h1 data-long={fill !== undefined} style={{ background: fill }}>
        {title}
      </h1>
      {hint && <p>{hint}</p>}
    </Heading>
    {children}
  </Layout>
);
