import styled from "styled-components";

import type { Snapshot } from "./participants.ts";
import type { Send } from "@/app/lib/useAction.ts";
import type { ReactNode } from "react";

import { promptsNeeded } from "@/modules/games/fishbowl/limits.ts";
import { widthOf } from "@/utils/text.ts";

import { RejectionNotice } from "@/app/components/ErrorNotice.tsx";
import { Popup } from "@/app/components/Popup.tsx";
import { Answers, Names, Question, Tag } from "@/app/components/Question.tsx";
import { Button, PlainButton } from "@/app/components/ui.tsx";
import { useAction } from "@/app/lib/useAction.ts";
import { text } from "@/app/text.ts";

import { Heading, Screen, Squad, StepTools } from "./HostScreen.tsx";
import { NameBowl } from "./NameBowl.tsx";
import { nicknameOf } from "./participants.ts";
import { TeamIcon } from "./TeamIcon.tsx";
import { teamFills } from "./teams.ts";

const OnPhone = styled.p`
  && {
    margin: 0.2rem 0 0;
  }
  font-size: 1.35rem;
  font-weight: 600;
  line-height: 1.3;
`;

/** The bowl between the teams, or above them where there is little room. */
const Table = styled.div`
  display: grid;
  flex: 1;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  margin-top: 0.8rem;
  > :first-child {
    grid-column: 1 / -1;
  }
  @media (min-width: 60rem) {
    grid-template-columns: 1fr 1.2fr 1fr;
    gap: 1.5rem;
    > :first-child {
      grid-column: 2;
      grid-row: 1;
    }
  }
`;

/** Few people are large. Many share the same space. */
const layouts = [
  { upTo: 4, columns: 1, size: "1.6rem", slot: "1.2rem", gap: "0.65rem" },
  { upTo: 12, columns: 2, size: "1.15rem", slot: "0.65rem", gap: "0.5rem" },
  {
    upTo: Infinity,
    columns: 3,
    size: "0.8rem",
    slot: "0.35rem",
    gap: "0.4rem",
  },
] as const;
type Layout = (typeof layouts)[number];

const Writers = styled(Squad)<{ $layout: Layout }>`
  ul {
    align-content: start;
    gap: ${({ $layout }) => $layout.gap};
  }
  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.2em;
    padding: 0.25em 0.55em 0.4em;
    border: var(--edge);
    border-radius: 1rem;
    background: color-mix(in srgb, var(--team) 32%, white);
    box-shadow: var(--lift);
    font-weight: 700;
    line-height: 1.15;
    text-align: left;
    white-space: normal;
    @media (min-width: 60rem) {
      font-size: ${({ $layout }) => $layout.size};
    }
  }
  li[data-sent="all"] {
    background: var(--team);
  }
  li[data-sent="none"] {
    border-color: #a08d98;
    border-style: dashed;
    background: none;
    box-shadow: none;
  }
`;

const Who = styled.div`
  container-type: inline-size;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.3em;
  small {
    color: #76596e;
    font-size: 0.68em;
    font-weight: 600;
  }
  svg {
    flex: none;
    width: 1.1em;
    padding: 0.2em;
    border-radius: 50%;
    background: var(--ink);
    fill: none;
    stroke: #fffdf6;
    stroke-width: 4.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
`;

/** One place for each name that someone may write. */
const Slots = styled.div<{ $count: number; $height: string }>`
  display: grid;
  grid-template-columns: repeat(${({ $count }) => $count}, 1fr);
  gap: min(0.4rem, ${({ $count }) => 12 / $count}cqw);
  i {
    height: ${({ $height }) => $height};
    border: max(1.5px, 0.1rem) dashed #a08d98;
    border-radius: 0.3rem;
  }
  i[data-sent] {
    border: max(1.5px, 0.1rem) solid var(--ink);
    background: var(--lemon);
  }
`;

/** Those who have written nothing, like their places behind the dialog. */
const Missing = styled.section`
  padding: 0.6rem 0.9rem 0.9rem;
  border: max(2px, 0.13rem) dashed #a08d98;
  border-radius: 1.2rem;
  background: #f7f1ea;
  && p {
    margin-bottom: 0.5rem;
  }
  li {
    border: max(2px, 0.13rem) dashed #a08d98;
  }
`;

type Props = {
  snapshot: Snapshot;
  send: Send;
  /** The settings form holds changes that the server has not seen. */
  unsaved: boolean;
  settings: ReactNode;
};

/** Everyone writes on their phone, and the room sees the bowl fill up. */
export function HostCollecting({ snapshot, send, unsaved, settings }: Props) {
  const { pin, view } = snapshot;
  const { busy, done, rejection, run } = useAction(send);
  const { maxPrompts } = view.settings;
  const sentBy = (id: string) => view.submissionCounts[id] ?? 0;
  const byTeam = view.teams.map((team) =>
    team.reduce((sum, id) => sum + sentBy(id), 0)
  );
  const total = byTeam.reduce((sum, names) => sum + names, 0);
  const players = view.teams.flat();
  const wanted = promptsNeeded(players.length) - total;
  const enough = wanted <= 0;
  const missing = players
    .filter((id) => sentBy(id) === 0)
    .map((id) => nicknameOf(snapshot, id));
  // Both teams look alike, so the larger one decides.
  const largest = Math.max(...view.teams.map((team) => team.length));
  const layout = layouts.find(({ upTo }) => largest <= upTo)!;

  return (
    <Screen>
      <Heading>{text.collecting.title}</Heading>
      <OnPhone>{text.collecting.onPhone(maxPrompts)}</OnPhone>
      <Table>
        <NameBowl byTeam={byTeam} />
        {view.teams.map((team, index) => (
          <Writers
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
            </h2>
            <ul>
              {team.map((id) => {
                const name = nicknameOf(snapshot, id);
                const sent = sentBy(id);
                const all = sent >= maxPrompts;
                const marked = all && layout.columns < 3;
                return (
                  <li
                    key={id}
                    data-sent={all ? "all" : sent > 0 ? "some" : "none"}
                  >
                    <Who>
                      <span
                        style={{
                          // Stays on one line, beside the mark if any.
                          fontSize: `min(1em, ${(marked ? 90 : 106) / widthOf(name)}cqw)`,
                        }}
                      >
                        {name}
                      </span>
                      {marked && (
                        <svg aria-hidden="true" viewBox="0 0 24 24">
                          <path d="M4 13l5 5L20 7" />
                        </svg>
                      )}
                      {sent === 0 && layout.columns === 1 && (
                        <small aria-hidden="true">
                          {text.collecting.nothing}
                        </small>
                      )}
                    </Who>
                    <Slots
                      role="img"
                      aria-label={text.collecting.sent(sent, maxPrompts)}
                      $count={maxPrompts}
                      $height={layout.slot}
                    >
                      {Array.from({ length: maxPrompts }, (_, slot) => (
                        <i key={slot} data-sent={slot < sent || undefined} />
                      ))}
                    </Slots>
                  </li>
                );
              })}
            </ul>
          </Writers>
        ))}
      </Table>
      <StepTools>
        <span>{text.play.forHost}</span>
        {settings}
        <span role="status">
          {text.join.room(pin)}
          {unsaved
            ? ` · ${text.settings.unsaved}`
            : !enough
              ? ` · ${text.collecting.wanted(wanted)}`
              : missing.length > 0 && ` · ${text.collecting.missing(missing)}`}
        </span>
        <div>
          <Popup
            main
            disabled={!enough || unsaved}
            label={
              enough ? text.collecting.startWith(total) : text.collecting.start
            }
            title={text.collecting.everyoneDone}
            width={48}
          >
            <Question>
              {missing.length > 0 && (
                <Missing>
                  <p>{text.collecting.nothingFrom}</p>
                  <Names $count={missing.length}>
                    {missing.map((name) => (
                      <Tag key={name}>{name}</Tag>
                    ))}
                  </Names>
                </Missing>
              )}
              <p>{text.collecting.lockHint}</p>
              <Answers>
                <form method="dialog">
                  <PlainButton type="submit">{text.lobby.wait}</PlainButton>
                </form>
                <Button
                  disabled={!enough || busy || done}
                  onClick={() =>
                    void run({
                      type: "fishbowl.lockPool",
                      expectedVersion: view.version,
                    })
                  }
                >
                  {busy ? text.confirming : text.collecting.startWith(total)}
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
