import { type FormEvent, useState } from "react";
import { catalog } from "../../constants/catalog.ts";
import type { View } from "../../modules/games/fishbowl/view.ts";
import type { ErrorCode } from "../../types/protocol.ts";
import {
  Button,
  Card,
  Columns,
  ErrorNotice,
  Field,
  Page,
  StatusNotice,
  Title,
} from "../components/ui.tsx";
import { errorCodeOf, joinRoom } from "../lib/api.ts";
import { navigate } from "../lib/router.ts";
import {
  clearGuest,
  type GuestSession,
  newToken,
  readGuest,
  saveGuest,
} from "../lib/session.ts";
import { useRoom } from "../lib/useRoom.ts";
import { messageFor } from "../messages.ts";

type JoinProps = { pin: string; onJoined: (session: GuestSession) => void };

function JoinForm({ pin, onJoined }: JoinProps) {
  const [nickname, setNickname] = useState(() => readGuest(pin)?.nickname ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);

  const join = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    // Reuse the token of an attempt whose answer was lost.
    const token = readGuest(pin)?.token ?? newToken();
    const session = { token, nickname: nickname.trim(), joined: false };
    saveGuest(pin, session);
    try {
      await joinRoom({ pin, nickname: session.nickname, token });
      const joined = { ...session, joined: true };
      saveGuest(pin, joined);
      onJoined(joined);
    } catch (caught) {
      const code = errorCodeOf(caught);
      // The token belongs to an older room that had the same PIN.
      if (code === "FORBIDDEN") clearGuest(pin);
      setError(code === "FORBIDDEN" ? "UNAUTHENTICATED" : code);
      setBusy(false);
    }
  };

  return (
    <Page>
      <Title>加入房間</Title>
      <p>房號 {pin}</p>
      <form onSubmit={(event) => void join(event)}>
        <Field>
          你的暱稱
          <input
            required
            maxLength={20}
            autoComplete="nickname"
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
          />
        </Field>
        <Button type="submit" disabled={busy || !nickname.trim()}>
          {busy ? "加入中…" : "加入"}
        </Button>
      </form>
      {error && <ErrorNotice>{messageFor(error)}</ErrorNotice>}
      {error === "ROOM_NOT_FOUND" && (
        <Button onClick={() => navigate("/")}>重新輸入房號</Button>
      )}
    </Page>
  );
}

type RoomProps = { pin: string; session: GuestSession; onLeave: () => void };

function Room({ pin, session, onLeave }: RoomProps) {
  const { snapshot, online, closed } = useRoom<View>(session.token);

  if (closed) {
    return (
      <Page>
        <ErrorNotice>{messageFor(closed)}</ErrorNotice>
        <Button
          onClick={() => {
            clearGuest(pin);
            onLeave();
          }}
        >
          重新加入
        </Button>
      </Page>
    );
  }
  if (!snapshot) {
    return (
      <Page>
        <StatusNotice>連線中…</StatusNotice>
      </Page>
    );
  }

  const { me, participants, view, gameId } = snapshot;
  const guests = participants.filter(({ role }) => role === "player");
  const { settings } = view;
  return (
    <Page>
      <Title>{catalog.find(({ id }) => id === gameId)?.title}</Title>
      {!online && <StatusNotice>連線中斷，正在重新連線…</StatusNotice>}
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
    </Page>
  );
}

export function GuestRoom({ pin }: { pin: string }) {
  const [session, setSession] = useState(() => {
    const saved = readGuest(pin);
    return saved?.joined ? saved : null;
  });
  if (!/^\d{6}$/.test(pin)) {
    return (
      <Page>
        <ErrorNotice>{messageFor("ROOM_NOT_FOUND")}</ErrorNotice>
        <Button onClick={() => navigate("/")}>重新輸入房號</Button>
      </Page>
    );
  }
  return session ? (
    <Room pin={pin} session={session} onLeave={() => setSession(null)} />
  ) : (
    <JoinForm pin={pin} onJoined={setSession} />
  );
}
