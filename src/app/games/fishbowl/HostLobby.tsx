import { useState } from "react";
import styled, { keyframes } from "styled-components";

import type { Snapshot } from "./participants.ts";
import type { Send } from "@/app/lib/useAction.ts";
import type { ReactNode } from "react";

import { MIN_TEAM_SIZE, TEAM_COUNT } from "@/modules/games/fishbowl/limits.ts";

import { RejectionNotice } from "@/app/components/ErrorNotice.tsx";
import { Popup } from "@/app/components/Popup.tsx";
import { Answers, Names, Question, Tag } from "@/app/components/Question.tsx";
import { Button, PlainButton } from "@/app/components/ui.tsx";
import { readTeams, saveTeams } from "@/app/lib/session.ts";
import { useAction } from "@/app/lib/useAction.ts";
import { text } from "@/app/text.ts";

import { Heading, Screen, Squad, StepTools } from "./HostScreen.tsx";
import { guestsOf, nicknameOf } from "./participants.ts";
import { RemovePlayer } from "./RemovePlayer.tsx";
import { TeamIcon } from "./TeamIcon.tsx";
import { placeGuests, switchTeam, teamFills, teamTints } from "./teams.ts";

const Cards = styled.div`
  display: grid;
  flex: 1;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  margin-top: 1rem;
  > :first-child {
    grid-column: 1 / -1;
  }
  @media (min-width: 60rem) {
    grid-template-columns: 1.19fr 1fr 1fr;
    gap: 1.5rem;
    > :first-child {
      grid-column: 1;
    }
  }
`;

/** Someone new lands in yellow, so that they find themselves at a glance. */
const land = keyframes`
  0% { opacity: 0; background: var(--lemon); transform: scale(.3) rotate(-14deg); }
  8% { opacity: 1; transform: scale(1.18) rotate(4deg); }
  14%, 88% { background: var(--lemon); transform: scale(1.04) rotate(-3deg); }
`;

/** Few names are large. Many share the same space. */
const layouts = [
  { upTo: 4, columns: 1, size: "1.8rem", height: "3.7rem" },
  { upTo: 12, columns: 2, size: "1.28rem", height: "3.3rem" },
  { upTo: Infinity, columns: 3, size: "0.95rem", height: "2.2rem" },
] as const;
type Layout = (typeof layouts)[number];

const Members = styled(Squad)<{ $layout: Layout }>`
  small {
    padding: 0 0.6em;
    border: var(--edge);
    border-radius: 1em;
    background: #fffdf6;
    font-size: 0.78em;
  }
  li {
    white-space: normal;
  }
  button {
    min-height: 44px;
    padding: 0.1rem 0.3rem;
    border-radius: 1rem;
    background: color-mix(in srgb, var(--team) 38%, white);
    line-height: 1.1;
    font-weight: 700;
    &:disabled {
      color: inherit;
    }
  }
  li[data-new] button {
    animation: ${land} 5s ease-out;
  }
  @media (min-width: 60rem) {
    button {
      min-height: max(44px, ${({ $layout }) => $layout.height});
      font-size: ${({ $layout }) => $layout.size};
    }
  }
`;

/** Each team has one of the friends, as long as there is room. */
const Mascot = styled.div<{ $team: number }>`
  position: absolute;
  bottom: -2.5rem;
  left: 50%;
  width: 12rem;
  aspect-ratio: 1;
  translate: -50%;
  background: url(/friends.webp) ${({ $team }) => ($team ? "right" : "left")}
    center / 200% auto no-repeat;
  @media (max-width: 60rem) {
    display: none;
  }
`;

/** Both teams in the dialog, which covers the cards. */
const Sides = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  section {
    padding: 0.5rem 0.6rem 0.9rem;
    border: var(--edge);
    border-radius: 1.2rem;
  }
  h3 {
    margin: 0 0 0.5rem;
    font-size: 1.1rem;
  }
  @media (min-width: 60rem) and (min-height: 35rem) {
    h3 {
      font-size: 1.5rem;
    }
  }
`;

type Props = {
  snapshot: Snapshot;
  send: Send;
  /** The settings form holds changes that the server has not seen. */
  unsaved: boolean;
  settings: ReactNode;
  joinCard: ReactNode;
  removePlayer: (participantId: string) => Promise<unknown>;
};

/** Gathers the players, on the first screen that the whole room sees. */
export function HostLobby({
  snapshot,
  send,
  unsaved,
  settings,
  joinCard,
  removePlayer,
}: Props) {
  const { roomId, view } = snapshot;
  const ids = guestsOf(snapshot).map(({ id }) => id);
  const [arranged, setArranged] = useState(() => readTeams(roomId));
  const [familiar, setFamiliar] = useState(ids);
  const { busy, done, rejection, run } = useAction(send);
  const teams = placeGuests(arranged, ids);
  const enough = teams.every((team) => team.length >= MIN_TEAM_SIZE);
  const wanted = MIN_TEAM_SIZE * TEAM_COUNT - ids.length;
  // Both teams look alike, so the larger one decides.
  const largest = Math.max(...teams.map((team) => team.length));
  const layout = layouts.find(({ upTo }) => largest <= upTo)!;
  const heading = enough ? text.lobby.ready : text.lobby.title;

  const move = (id: string) => {
    const next = switchTeam(teams, id);
    setArranged(next);
    saveTeams(roomId, next);
    setFamiliar((known) => [...known, id]);
  };

  return (
    <Screen>
      <Heading key={heading}>{heading}</Heading>
      <Cards>
        {joinCard}
        {teams.map((team, index) => (
          <Members
            key={text.teamNames[index]}
            aria-label={text.teamNames[index]}
            $color={teamFills[index]!}
            $playing={false}
            $columns={layout.columns}
            $layout={layout}
          >
            <h2>
              <TeamIcon team={index} />
              {text.teamNames[index]}
              <small>{team.length}</small>
            </h2>
            <ul>
              {team.map((id) => (
                <li
                  key={id}
                  data-new={familiar.includes(id) ? undefined : true}
                  onAnimationEnd={() => setFamiliar((known) => [...known, id])}
                >
                  <PlainButton disabled={busy || done} onClick={() => move(id)}>
                    {nicknameOf(snapshot, id)}
                  </PlainButton>
                </li>
              ))}
            </ul>
            {layout.columns === 1 && <Mascot $team={index} />}
          </Members>
        ))}
      </Cards>
      <StepTools>
        <span>{text.play.forHost}</span>
        {settings}
        {ids.length > 0 && (
          <RemovePlayer
            snapshot={snapshot}
            teams={teams}
            remove={removePlayer}
          />
        )}
        <span role="status">
          {text.lobby.joined(ids.length)} ·{" "}
          {unsaved
            ? text.settings.unsaved
            : enough
              ? text.lobby.howToSwitch
              : wanted > 0
                ? text.lobby.wanted(wanted)
                : text.lobby.teamTooSmall(MIN_TEAM_SIZE)}
        </span>
        <div>
          <Popup
            main
            disabled={!enough || unsaved}
            label={enough ? text.lobby.startWith(ids.length) : text.lobby.start}
            title={text.lobby.everyoneIn}
            width={54}
          >
            <Question>
              <Sides>
                {teams.map((team, index) => (
                  <section
                    key={text.teamNames[index]}
                    style={{ background: teamTints[index] }}
                  >
                    <h3>
                      <TeamIcon team={index} /> {text.teamNames[index]}
                    </h3>
                    <Names $count={largest}>
                      {team.map((id) => (
                        <Tag key={id}>{nicknameOf(snapshot, id)}</Tag>
                      ))}
                    </Names>
                  </section>
                ))}
              </Sides>
              <p>{text.lobby.startHint}</p>
              <Answers>
                <form method="dialog">
                  <PlainButton type="submit">{text.lobby.wait}</PlainButton>
                </form>
                <Button
                  disabled={!enough || busy || done}
                  onClick={() =>
                    void run({
                      type: "fishbowl.lockRoster",
                      expectedVersion: view.version,
                      teams,
                    })
                  }
                >
                  {busy ? text.confirming : text.lobby.lock}
                </Button>
              </Answers>
            </Question>
            <RejectionNotice rejection={rejection} />
          </Popup>
        </div>
      </StepTools>
    </Screen>
  );
}
