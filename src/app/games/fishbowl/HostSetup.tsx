import { useState } from "react";
import styled from "styled-components";

import type { View } from "../../../modules/games/fishbowl/view.ts";
import type { Send } from "../../lib/useAction.ts";
import type { Snapshot } from "./participants.ts";

import {
  MIN_TEAM_SIZE,
  promptsNeeded,
  TEAM_COUNT,
} from "../../../modules/games/fishbowl/limits.ts";

import {
  Button,
  Card,
  PlainButton,
  RejectionNotice,
  StatusNotice,
} from "../../components/ui.tsx";
import { readTeams, saveTeams } from "../../lib/session.ts";
import { useAction } from "../../lib/useAction.ts";
import { text } from "../../text.ts";

import { guestsOf, nicknameOf } from "./participants.ts";
import { SettingsForm } from "./SettingsForm.tsx";
import { placeGuests, switchTeam, teamFills } from "./teams.ts";

const Teams = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  margin: 1rem 0;

  section:first-child h3 {
    background: ${teamFills[0]};
  }
  section:last-child h3 {
    background: ${teamFills[1]};
  }
  button {
    min-height: max(44px, 2rem);
    padding: 0.1rem;
  }
  section:first-child button {
    background: #ffdeec;
  }
  section:last-child button {
    background: #d8fff0;
  }
  h3 {
    text-align: center;
    border-radius: 0.6rem;
    margin: 0 0 0.5rem;
  }

  ul {
    display: grid;
    gap: 0.4rem;
    @media (min-width: 60em) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.6rem;
    }
    padding: 0.25rem 0.25rem 0.45rem;
    margin: 0;
    list-style: none;
  }

  li {
    overflow-wrap: anywhere;
  }
`;

type StepProps = {
  snapshot: Snapshot;
  send: Send;
  /** The settings form holds changes that the server has not seen. */
  unsaved: boolean;
};

const UnsavedNotice = () => (
  <StatusNotice>{text.settings.unsaved}</StatusNotice>
);

export function LobbyCard({ snapshot, send, unsaved }: StepProps) {
  const { roomId, view } = snapshot;
  const guests = guestsOf(snapshot);
  const [arranged, setArranged] = useState(() => readTeams(roomId));
  const { busy, done, rejection, run } = useAction(send);
  const teams = placeGuests(
    arranged,
    guests.map(({ id }) => id)
  );
  const enough = teams.every((team) => team.length >= MIN_TEAM_SIZE);

  const move = (id: string) => {
    const next = switchTeam(teams, id);
    setArranged(next);
    saveTeams(roomId, next);
  };

  return (
    <Card>
      <h2>{text.lobby.joined(guests.length)}</h2>
      {guests.length === 0 ? (
        <p>{text.lobby.nobody(MIN_TEAM_SIZE * TEAM_COUNT)}</p>
      ) : (
        <>
          <div>{text.lobby.howToSwitch}</div>
          <Teams>
            {teams.map((team, index) => (
              <section
                key={text.teamNames[index]}
                aria-label={text.teamNames[index]}
              >
                <h3>
                  {text.teamNames[index]} ({team.length})
                </h3>
                <ul>
                  {team.map((id) => (
                    <li key={id}>
                      <PlainButton
                        type="button"
                        disabled={busy || done}
                        onClick={() => move(id)}
                      >
                        {nicknameOf(snapshot, id)}
                      </PlainButton>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </Teams>
        </>
      )}
      {!enough && guests.length > 0 && (
        <p>{text.lobby.teamTooSmall(MIN_TEAM_SIZE)}</p>
      )}
      {unsaved && <UnsavedNotice />}
      <Button
        disabled={!enough || unsaved || busy || done}
        onClick={() =>
          void run({
            type: "fishbowl.lockRoster",
            expectedVersion: view.version,
            teams,
          })
        }
      >
        {busy ? text.confirming : text.lobby.start}
      </Button>
      <p>
        <small>{text.lobby.startHint}</small>
      </p>
      <RejectionNotice rejection={rejection} />
    </Card>
  );
}

export function CollectingCard({ snapshot, send, unsaved }: StepProps) {
  const { view } = snapshot;
  const { busy, done, rejection, run } = useAction(send);
  const counts = Object.values(view.submissionCounts);
  const missing = counts.filter((count) => count === 0).length;
  const needed = promptsNeeded(counts.length);
  const available = counts.reduce((sum, count) => sum + count, 0);
  const enough = available >= needed;

  return (
    <Card>
      <h2>{text.collecting.total(available)}</h2>
      <Teams>
        {view.teams.map((team, index) => (
          <section
            key={text.teamNames[index]}
            aria-label={text.teamNames[index]}
          >
            <h3>{text.teamNames[index]}</h3>
            <ul>
              {team.map((id) => (
                <li key={id}>
                  {nicknameOf(snapshot, id)}:{" "}
                  {text.collecting.sent(view.submissionCounts[id] ?? 0)}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </Teams>
      {enough ? (
        <p>
          {text.collecting.enough}
          {missing > 0 && ` ${text.collecting.missing(missing)}`}
        </p>
      ) : (
        <StatusNotice>{text.collecting.notEnough(needed)}</StatusNotice>
      )}
      {unsaved && <UnsavedNotice />}
      <Button
        disabled={!enough || unsaved || busy || done}
        onClick={() =>
          void run({
            type: "fishbowl.lockPool",
            expectedVersion: view.version,
          })
        }
      >
        {busy ? text.confirming : text.collecting.lock}
      </Button>
      <p>
        <small>{text.collecting.lockHint}</small>
      </p>
      <RejectionNotice rejection={rejection} />
    </Card>
  );
}

export function SettingsCard({
  view,
  send,
  onEdited,
}: {
  view: View;
  send: Send;
  onEdited: (edited: boolean) => void;
}) {
  const { busy, done, rejection, run } = useAction(send);
  return (
    <Card>
      <SettingsForm
        // Start over from the stored values when they change.
        key={JSON.stringify(view.settings)}
        initial={view.settings}
        submitLabel={busy ? text.confirming : text.settings.save}
        busy={busy}
        onEdited={onEdited}
        onSubmit={(settings) =>
          void run({
            type: "fishbowl.configure",
            expectedVersion: view.version,
            settings,
          })
        }
      />
      {done && <StatusNotice>{text.settings.saved}</StatusNotice>}
      <RejectionNotice rejection={rejection} />
    </Card>
  );
}
