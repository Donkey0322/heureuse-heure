import { type ReactNode, useState } from "react";
import styled from "styled-components";
import {
  sceneCapacity,
  scenesNeeded,
  turnsAffordable,
} from "../../../modules/games/fishbowl/capacity.ts";
import {
  MIN_TEAM_SIZE,
  settingsLimits,
} from "../../../modules/games/fishbowl/limits.ts";
import type { View } from "../../../modules/games/fishbowl/view.ts";
import type { RoomSnapshot } from "../../../types/room.ts";
import {
  Button,
  Card,
  Columns,
  ErrorNotice,
  RejectionNotice,
  StatusNotice,
  Title,
} from "../../components/ui.tsx";
import { readTeams, saveTeams } from "../../lib/session.ts";
import { type Send, useAction } from "../../lib/useAction.ts";
import { SettingsForm } from "./SettingsForm.tsx";
import { placeGuests, switchTeam, teamNames } from "./teams.ts";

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

const GuestButton = styled.button`
  width: 100%;
  min-height: 2.75rem;
  padding: 0.25rem 0.75rem;
  border: 1px solid #52618a;
  border-radius: 0.5rem;
  background-color: #2b3d6b;
  color: inherit;
  font: inherit;
  cursor: pointer;
  overflow-wrap: anywhere;
`;

type Props = {
  snapshot: RoomSnapshot<View>;
  send: Send;
  /** How to join, shown prominently until the teams are fixed. */
  joinCard: ReactNode;
};
type StepProps = {
  snapshot: RoomSnapshot<View>;
  send: Send;
  /** The settings form holds changes that the server has not seen. */
  unsaved: boolean;
};

const guestsOf = ({ participants }: RoomSnapshot<View>) =>
  participants.filter(({ role }) => role === "player");

const nicknameOf = (snapshot: RoomSnapshot<View>, id: string) =>
  snapshot.participants.find((participant) => participant.id === id)?.nickname;

const UnsavedNotice = () => (
  <StatusNotice>遊戲設定改了但還沒儲存。請先儲存，再繼續。</StatusNotice>
);

function LobbyCard({ snapshot, send, unsaved }: StepProps) {
  const { matchId, view } = snapshot;
  const { maxPairs, turnsPerTeam } = view.settings;
  const guests = guestsOf(snapshot);
  const [arranged, setArranged] = useState(() => readTeams(matchId));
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
    saveTeams({ matchId, teams: next });
  };

  return (
    <Card>
      <h2>已加入 {guests.length} 人</h2>
      {guests.length === 0 ? (
        <p>還沒有人加入。至少要 {MIN_TEAM_SIZE * 2} 位參加者才能開始。</p>
      ) : (
        <>
          <div>點名字可以換隊。</div>
          <Teams>
            {teams.map((team, index) => (
              <section key={teamNames[index]} aria-label={teamNames[index]}>
                <h3>
                  {teamNames[index]}（{team.length}）
                </h3>
                <ul>
                  {team.map((id) => (
                    <li key={id}>
                      <GuestButton
                        type="button"
                        disabled={busy || done}
                        onClick={() => move(id)}
                      >
                        {nicknameOf(snapshot, id)}
                      </GuestButton>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </Teams>
        </>
      )}
      {!enough && guests.length > 0 && (
        <p>每隊至少要 {MIN_TEAM_SIZE} 人才能開始。</p>
      )}
      {enough && (
        <p>
          照目前設定，{guests.length} 人中有 {clueGivers} 人會上台提示。
          {clueGivers < guests.length && "想讓更多人上台，可以增加回合數。"}
        </p>
      )}
      {enough && possible < needed && (
        <StatusNotice>
          題目會不夠：需要 {needed} 題，每人都交滿也只有 {possible}{" "}
          題。請提高每人題數，或減少回合數。
        </StatusNotice>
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
        {busy ? "確認中…" : "確定分隊，開始出題"}
      </Button>
      <p>
        <small>開始出題後就不能再換隊，之後加入的人這場只能觀戰。</small>
      </p>
      <RejectionNotice rejection={rejection} />
    </Card>
  );
}

function CollectingCard({ snapshot, send, unsaved }: StepProps) {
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
      <h2>
        可用題目 {available} / {needed}
      </h2>
      <div>每回合一題，另外每隊備用一題。</div>
      <Teams>
        {view.teams.map((team, index) => (
          <section key={teamNames[index]} aria-label={teamNames[index]}>
            <h3>{teamNames[index]}</h3>
            <ul>
              {team.map((id) => (
                <li key={id}>
                  {nicknameOf(snapshot, id)}：
                  {view.submissionCounts[id]
                    ? `已交 ${view.submissionCounts[id]} 題`
                    : "還沒交"}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </Teams>
      {enough ? (
        <p>
          題目夠了，可以開始。
          {missing > 0 && `還有 ${missing} 人沒交，也可以再等等。`}
        </p>
      ) : (
        <StatusNotice>
          題目還不夠。
          {possible >= needed
            ? "請大家多交一些。"
            : maxPairs < settingsLimits.maxPairs.max
              ? "就算每人都交滿也不夠，請提高每人題數，或減少回合數。"
              : "就算每人都交滿也不夠，請減少回合數。"}
          {affordable > 0 &&
            `現在的題目夠每隊玩 ${affordable} 回合。`}
        </StatusNotice>
      )}
      {!enough && counts.reduce((sum, count) => sum + count, 0) > available && (
        <p>
          <small>
            同一題的地點和動作要來自不同人，所以太少人交題時，有些還配不起來。
          </small>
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
        {busy ? "確認中…" : "鎖定題目"}
      </Button>
      <p>
        <small>鎖定後，題目和設定都不能再改。</small>
      </p>
      <RejectionNotice rejection={rejection} />
    </Card>
  );
}

function SettingsCard({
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
      <h2>遊戲設定</h2>
      <SettingsForm
        // Start over from the stored values when they change.
        key={JSON.stringify(view.settings)}
        initial={view.settings}
        submitLabel={busy ? "確認中…" : "儲存設定"}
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
      {done && <StatusNotice>已儲存。</StatusNotice>}
      <RejectionNotice rejection={rejection} />
    </Card>
  );
}

const titles: Partial<Record<View["phase"], string>> = {
  LOBBY: "等大家加入",
  COLLECTING: "大家出題中",
};

export function HostView({ snapshot, send, joinCard }: Props) {
  const { matchId, view } = snapshot;
  // Remembers which stored settings were edited, so that saving, or a change
  // made on another screen, clears the flag together with the form.
  const stored = JSON.stringify(view.settings);
  const [editedFrom, setEditedFrom] = useState<string | null>(null);
  const step = { snapshot, send, unsaved: editedFrom === stored };
  const preparing = view.phase === "LOBBY" || view.phase === "COLLECTING";

  if (!preparing) {
    return (
      <>
        <Title>題目準備好了</Title>
        <Columns>
          <Card>
            <h2>共 {view.totalTurns} 回合</h2>
            <div>題目已經鎖定並配對好，每隊另有一題備用。</div>
            <ErrorNotice>接下來的遊戲畫面還在製作中。</ErrorNotice>
          </Card>
        </Columns>
      </>
    );
  }

  return (
    <>
      <Title>{titles[view.phase]}</Title>
      {view.phase === "COLLECTING" && <p>房號 {snapshot.pin}</p>}
      <Columns>
        {view.phase === "LOBBY" && joinCard}
        {view.phase === "LOBBY" ? (
          <LobbyCard key={matchId} {...step} />
        ) : (
          <CollectingCard {...step} />
        )}
        <SettingsCard
          view={view}
          send={send}
          onEdited={(edited) => setEditedFrom(edited ? stored : null)}
        />
      </Columns>
    </>
  );
}
