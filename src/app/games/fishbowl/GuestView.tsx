import type { View } from "../../../modules/games/fishbowl/view.ts";
import type { RoomSnapshot } from "../../../types/room.ts";
import { Card, Columns, Title } from "../../components/ui.tsx";
import type { Send } from "../../lib/useAction.ts";
import { PromptForm } from "./PromptForm.tsx";
import { teamNames } from "./teams.ts";

type Props = { snapshot: RoomSnapshot<View>; send: Send };

function Lobby({ snapshot }: Props) {
  const { me, participants, pin, view } = snapshot;
  const guests = participants.filter(({ role }) => role === "player");
  const { settings } = view;
  return (
    <>
      <Title>Fishbowl</Title>
      <p>
        <strong>{guests.find(({ id }) => id === me.id)?.nickname}</strong>
        ，你已經加入了，等關主開始。
      </p>
      <Columns>
        <Card>
          <h2>這場怎麼玩</h2>
          <div>每人最多出 {settings.maxPairs} 題</div>
          <div>每隊 {settings.turnsPerTeam} 回合</div>
          <div>每回合 {settings.turnSeconds} 秒</div>
        </Card>
        <Card>
          <h2>已加入 {guests.length} 人</h2>
          <div>房號 {pin}</div>
        </Card>
      </Columns>
    </>
  );
}

function Collecting({ snapshot, send }: Props) {
  const { matchId, view } = snapshot;
  const { maxPairs } = view.settings;
  const own = view.ownSubmissions;
  const counts = Object.values(view.submissionCounts);
  // Offer one empty slot at a time, so that submitting fewer feels normal.
  const slots = Array.from({ length: maxPairs }, (_, slot) => slot);
  const empty = slots.find((slot) => !own.some((pair) => pair.slot === slot));
  return (
    <>
      <p>
        每題寫一個地點和一個動作。遊戲會把不同人的地點和動作混在一起，變成要比手畫腳的題目。
      </p>
      <p>
        <strong>
          已交 {own.length} 題，最多 {maxPairs} 題
        </strong>
        {own.length > 0 && empty !== undefined && "。想到再出，不用交滿。"}
        {own.length === 0 && "。其他人和關主都看不到你寫了什麼。"}
      </p>
      <p>
        全部 {counts.length} 人中，{counts.filter((n) => n > 0).length}{" "}
        人已經交題。
      </p>
      <Columns>
        {slots
          .filter((slot) => slot === empty || own.some((o) => o.slot === slot))
          .map((slot) => {
            const stored = own.find((pair) => pair.slot === slot);
            return (
              <PromptForm
                key={`${matchId}:${slot}:${stored?.revision ?? 0}`}
                slot={slot}
                stored={stored}
                send={send}
              />
            );
          })}
      </Columns>
    </>
  );
}

export function GuestView({ snapshot, send }: Props) {
  const { me, participants, view } = snapshot;
  if (view.phase === "LOBBY") return <Lobby snapshot={snapshot} send={send} />;

  const team = view.teams.findIndex((ids) => ids.includes(me.id));
  if (team === -1) {
    return (
      <>
        <Title>這場先觀戰</Title>
        <p>分隊已經確定了，下一場就能一起玩。</p>
      </>
    );
  }
  const teammates = participants.filter(
    ({ id }) => id !== me.id && view.teams[team]!.includes(id)
  );
  return (
    <>
      <Title>你在 {teamNames[team]}</Title>
      <p>隊友：{teammates.map(({ nickname }) => nickname).join("、")}</p>
      {view.phase === "COLLECTING" ? (
        <Collecting snapshot={snapshot} send={send} />
      ) : (
        <p>題目都準備好了，等關主開始。</p>
      )}
    </>
  );
}
