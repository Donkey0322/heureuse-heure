import { useState } from "react";
import styled, { keyframes } from "styled-components";

import type { Snapshot } from "./participants.ts";
import type { ReactNode } from "react";

import { Popup } from "@/app/components/Popup.tsx";
import { Art } from "@/app/components/Scenes.tsx";
import { text } from "@/app/text.ts";

import { Confetti, Pager } from "./FinalResult.tsx";
import { Heading, Screen } from "./HostScreen.tsx";
import { nicknameOf, winnersOf } from "./participants.ts";
import { Rays } from "./RoundOver.tsx";
import { Crown } from "./TeamBoard.tsx";
import { teamFills, teamIcons } from "./teams.ts";

/** The end of a match on the big screen: a stage for the winners. */

const Final = styled(Screen)`
  align-items: center;
  justify-content: space-evenly;
  gap: 1.1rem;
`;

const Winner = styled(Heading)`
  font-size: clamp(2.6rem, 10vw, 6rem);
  line-height: 1;
`;

/** Team A stays on the left, whoever wins, as during the game. */
const Podium = styled.div<{ $columns: string }>`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  justify-content: center;
  gap: 1.9rem;
  width: 100%;
  max-width: 62rem;
  /* Room for the crown. */
  padding-top: 1.6rem;
  @media (min-width: 56rem) {
    grid-template-columns: ${({ $columns }) => $columns};
    align-items: end;
  }
`;

const land = keyframes`
  from { opacity: 0; transform: translateY(5rem) scale(0.9); }
  65% { transform: translateY(-0.6rem) scale(1.02); }
`;

const Squad = styled.section`
  position: relative;
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  border: max(3px, 0.2rem) solid var(--ink);
  border-radius: 1.8rem;
  box-shadow: 0 0.4rem var(--ink);
  text-align: center;
  animation: ${land} 0.5s ease-out backwards;
  h2 {
    margin: 0;
    line-height: 1.1;
  }
  [role="status"] {
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    line-height: 1;
  }
`;

const Best = styled(Squad)<{ $shared: boolean }>`
  gap: ${({ $shared }) => ($shared ? "1rem" : "0.4rem")};
  min-height: ${({ $shared }) => ($shared ? "19.5rem" : "21.5rem")};
  padding: ${({ $shared }) => ($shared ? "1.4rem 1.2rem 1.3rem" : "0.9rem 1.4rem 1.3rem")};
  /* The runner-up is there first. */
  animation-delay: 0.35s;
  h2 {
    font-size: min(2.4rem, ${({ $shared }) => ($shared ? 10 : 7.5)}cqw);
  }
  @media (max-width: 56rem) {
    min-height: 0;
    order: -1;
  }
`;

const Result = styled.div`
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  > :last-child {
    flex: 1;
  }
`;

const Trophy = styled(Art)`
  flex: none;
  width: min(18rem, 46cqw);
  /* The picture has room around it, which the card does not need. */
  margin: -1.5rem 0 -1.2rem;
`;

/** Three digits have to fit as well as two. */
const Points = styled.div<{ $size: string }>`
  font-size: ${({ $size }) => $size};
`;

/** At most this many rem, and this much of the card, for all digits together. */
const sizeOf = (score: number, largest: number, share: number) => {
  const length = Math.max(2, String(score).length);
  return `min(${largest * Math.min(1, 2.35 / length)}rem, ${share / length}cqw)`;
};

const Other = styled(Squad)`
  min-height: 15.3rem;
  background: #fffdf6;
  h2 {
    padding: 0.5rem;
    border-bottom: inherit;
    border-radius: 1.6rem 1.6rem 0 0;
    font-size: min(1.9rem, 9cqw);
  }
  > :nth-child(2) {
    flex: 1;
    align-content: center;
    padding: 0.5rem 0;
  }
  > ul {
    padding: 0 1rem 1.1rem;
  }
  @media (max-width: 56rem) {
    min-height: 0;
  }
`;

const Prize = styled(Crown)`
  && {
    top: -3rem;
    left: auto;
    right: 2.2rem;
    width: min(5.3rem, 20cqw);
    rotate: 26deg;
    animation-delay: 0.95s;
  }
  path {
    fill: #ffd235;
  }
`;

const Members = styled.ul<{ $small: boolean }>`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: ${({ $small }) => ($small ? "0.25rem 0.35rem" : "0.4rem")};
  margin: 0;
  padding: 0;
  list-style: none;
  li {
    max-width: 100%;
    padding: 0.1em 0.65em;
    border: var(--edge);
    border-radius: 0.6em;
    background: #fffdf6;
    font-size: ${({ $small }) => ($small ? "1.05rem" : "1.35rem")};
    font-weight: 700;
    line-height: 1.3;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  ${Other} & li {
    border-color: #a08d98;
    font-size: ${({ $small }) => ($small ? "0.9rem" : "1.05rem")};
    font-weight: 600;
  }
`;

const Rounds = styled.ol`
  display: flex;
  margin: 0;
  padding: 0;
  border: var(--edge);
  border-radius: 1.25rem;
  background: #fffdf6;
  box-shadow: 0 0.3rem var(--ink);
  list-style: none;
  li {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    padding: 0.35rem 1.3rem;
    font-size: 1.15rem;
    font-weight: 600;
    white-space: nowrap;
  }
  li + li {
    border-left: 3px solid #e6d9cc;
  }
  li span {
    margin-right: auto;
  }
  b {
    min-width: 2.2em;
    border: var(--edge);
    border-color: transparent;
    border-radius: 0.6em;
    font-size: 1.35rem;
    font-variant-numeric: tabular-nums;
    line-height: 1.35;
    text-align: center;
  }
  @media (max-width: 48rem) {
    flex-direction: column;
    width: min(100%, 22rem);
    li + li {
      border-top: 3px solid #e6d9cc;
      border-left: 0;
    }
  }
`;

const Steps = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.8rem 1.1rem;
  /* The ones that open a dialog, but nothing inside of it. */
  > [aria-haspopup] {
    min-height: 3rem;
    padding-inline: 1.3rem;
    box-shadow: var(--lift);
    font-size: 1.2rem;
    font-weight: 600;
  }
  > [role="alert"] {
    order: 1;
    margin: 0;
  }
`;

const Slips = styled.ul<{ $paged: boolean }>`
  display: flex;
  flex-wrap: wrap;
  align-content: center;
  justify-content: center;
  gap: 0.85rem 0.95rem;
  /* So that the buttons below stay in place from page to page. */
  min-height: ${({ $paged }) => ($paged ? "min(21rem, 52svh)" : "0")};
  margin: 1.4rem 0 0;
  padding: 0;
  list-style: none;
  li {
    max-width: 100%;
    padding: 0.4rem 1.05rem;
    border: var(--edge);
    border-radius: 0.6rem;
    box-shadow: 0 0.18rem var(--ink);
    font-size: 1.4rem;
    font-weight: 600;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
`;

const papers = ["#fff1a8", "#e0ccff", "#fffdf6", "#ffc4da", "#c3f5e3"];
const turns = [-2, 1.5, -1, 2.2, -1.6, 0.8, 2];
const PAGE_SIZE = 20;

/** In a dialog, so that a long list does not push the winners off the TV. */
function AllNames({ names }: { names: string[] }) {
  const [start, setStart] = useState(0);
  const paged = names.length > PAGE_SIZE;
  return (
    <Popup
      wide
      label={text.result.seeNames(names.length)}
      title={text.result.names}
    >
      <Slips $paged={paged}>
        {names.slice(start, start + PAGE_SIZE).map((name, index) => (
          <li
            key={name}
            style={{
              // Never the same color twice in a row.
              background: papers[(index * 2) % papers.length],
              rotate: `${turns[index % turns.length]}deg`,
            }}
          >
            {name}
          </li>
        ))}
      </Slips>
      {paged && (
        <Pager
          start={start}
          size={PAGE_SIZE}
          total={names.length}
          onChange={setStart}
        />
      )}
    </Popup>
  );
}

type Props = {
  snapshot: Snapshot;
  /** The way to the next match. */
  playAgain: ReactNode;
  fixScore: ReactNode;
};

export function HostFinal({ snapshot, playAgain, fixScore }: Props) {
  const { names, ranks, roundScores, scores, teams } = snapshot.view;
  const winners = winnersOf(snapshot);
  const shared = winners.length > 1;
  const crowded = teams.some((ids) => ids.length > 8);
  const columns = shared
    ? "25rem 25rem"
    : teams.map((_, team) => (winners[0] === team ? "2fr" : "1fr")).join(" ");
  return (
    <Final>
      <Rays
        style={{
          ["--center" as string]: shared ? "50%" : winners[0] ? "65%" : "35%",
        }}
      />
      <Confetti pieces={60} />
      <Winner>
        {shared
          ? text.result.tie
          : text.result.wins(text.teamNames[winners[0]!]!)}
      </Winner>
      <Podium $columns={columns} style={{ justifyContent: "center" }}>
        {teams.map((ids, team) => {
          const label = `${text.play.score}: ${text.teamNames[team]}`;
          const best = ranks?.[team] === 1;
          const name = (
            <h2 style={best ? undefined : { background: teamFills[team] }}>
              <span aria-hidden="true">{teamIcons[team]}</span>{" "}
              {text.teamNames[team]}
            </h2>
          );
          const points = (
            <Points
              role="status"
              $size={
                !best
                  ? sizeOf(scores[team]!, 6, 62)
                  : shared
                    ? sizeOf(scores[team]!, crowded ? 6.8 : 9.7, 110)
                    : sizeOf(scores[team]!, 11, 62)
              }
            >
              {scores[team]}
            </Points>
          );
          const members = (
            <Members $small={crowded}>
              {ids.map((id) => (
                <li key={id}>{nicknameOf(snapshot, id)}</li>
              ))}
            </Members>
          );
          return best ? (
            <Best
              key={team}
              aria-label={label}
              $shared={shared}
              style={{ background: teamFills[team] }}
            >
              <Prize />
              <Result>
                {!shared && <Trophy $scene="trophy" />}
                <div>
                  {name}
                  {points}
                </div>
              </Result>
              {members}
            </Best>
          ) : (
            <Other key={team} aria-label={label}>
              {name}
              {points}
              {members}
            </Other>
          );
        })}
      </Podium>
      <Rounds>
        {roundScores.map((earned, round) => (
          <li key={round}>
            <span>{text.rounds[round]!.name}</span>
            {earned.map((points, team) => (
              <b
                key={team}
                aria-label={`${text.teamNames[team]}: ${points}`}
                style={
                  earned.every(
                    (other, index) => index === team || points > other
                  )
                    ? {
                        background: teamFills[team],
                        borderColor: "var(--ink)",
                      }
                    : undefined
                }
              >
                {points}
              </b>
            ))}
          </li>
        ))}
      </Rounds>
      <Steps>
        {names && <AllNames names={names} />}
        {playAgain}
        {fixScore}
      </Steps>
    </Final>
  );
}
