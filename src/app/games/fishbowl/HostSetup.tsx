import { useState } from "react";
import styled from "styled-components";
import {
  sceneCapacity,
  scenesNeeded,
  turnsAffordable,
} from "../../../modules/games/fishbowl/capacity.ts";
import {
  MIN_TEAM_SIZE,
  TEAM_COUNT,
  settingsLimits,
} from "../../../modules/games/fishbowl/limits.ts";
import type { View } from "../../../modules/games/fishbowl/view.ts";
import {
  Button,
  Card,
  PlainButton,
  RejectionNotice,
  StatusNotice,
} from "../../components/ui.tsx";
import { readTeams, saveTeams } from "../../lib/session.ts";
import { type Send, useAction } from "../../lib/useAction.ts";
import { text } from "../../text.ts";
import { guestsOf, nicknameOf, type Snapshot } from "./participants.ts";
import { SettingsForm } from "./SettingsForm.tsx";
import { placeGuests, switchTeam } from "./teams.ts";

const Teams = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  margin: 1rem 0;

  h3 {
    margin: 0 0 0.5rem;
  }

  ul {
    display: grid;
    gap: 0.5rem;
    margin: 0;
    padding: 0;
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
  const { maxPairs, turnsPerTeam } = view.settings;
  const guests = guestsOf(snapshot);
  const [arranged, setArranged] = useState(() => readTeams(roomId));
  const { busy, done, rejection, run } = useAction(send);
  const teams = placeGuests(
    arranged,
    guests.map(({ id }) => id)
  );
  const enough = teams.every((team) => team.length >= MIN_TEAM_SIZE);
  const clueGivers = teams.reduce(
    (sum, team) => sum + Math.min(turnsPerTeam, team.length),
    0
  );
  const needed = scenesNeeded(turnsPerTeam);
  const possible = sceneCapacity(guests.map(() => maxPairs));

  const move = (id: string) => {
    const next = switchTeam(teams, id);
    setArranged(next);
    saveTeams({ roomId, teams: next });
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
              <section key={text.teamNames[index]} aria-label={text.teamNames[index]}>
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
      {enough && (
        <p>
          {text.lobby.clueGivers(clueGivers, guests.length)}
          {clueGivers < guests.length && ` ${text.lobby.moreTurns}`}
        </p>
      )}
      {enough && possible < needed && (
        <StatusNotice>{text.lobby.notEnough(needed, possible)}</StatusNotice>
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
  const { maxPairs, turnsPerTeam } = view.settings;
  const { busy, done, rejection, run } = useAction(send);
  const counts = Object.values(view.submissionCounts);
  const missing = counts.filter((count) => count === 0).length;
  const needed = scenesNeeded(turnsPerTeam);
  const available = sceneCapacity(counts);
  const possible = sceneCapacity(counts.map(() => maxPairs));
  const affordable = turnsAffordable(available);
  const enough = available >= needed;

  return (
    <Card>
      <h2>{text.collecting.usable(available, needed)}</h2>
      <div>{text.collecting.explain}</div>
      <Teams>
        {view.teams.map((team, index) => (
          <section key={text.teamNames[index]} aria-label={text.teamNames[index]}>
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
        <StatusNotice>
          {text.collecting.notEnough}{" "}
          {possible >= needed
            ? text.collecting.askForMore
            : maxPairs < settingsLimits.maxPairs.max
              ? text.collecting.raiseMaximum
              : text.collecting.fewerTurns}
          {affordable > 0 &&
            ` ${text.collecting.affordable(affordable)}`}
        </StatusNotice>
      )}
      {!enough && counts.reduce((sum, count) => sum + count, 0) > available && (
        <p>
          <small>{text.collecting.whyUnusable}</small>
        </p>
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
      <h2>{text.settings.title}</h2>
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
