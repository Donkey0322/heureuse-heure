import { type FormEvent, useState } from "react";
import { MAX_NICKNAME_CHARACTERS } from "../../constants/room.ts";
import type { View } from "../../modules/games/fishbowl/view.ts";
import type { ErrorCode } from "../../types/protocol.ts";
import { tidySpaces } from "../../utils/text.ts";
import {
  Button,
  ErrorNotice,
  Field,
  Page,
  StatusNotice,
  Title,
} from "../components/ui.tsx";
import { GuestView } from "../games/fishbowl/GuestView.tsx";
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
import { text } from "../text.ts";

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
    const session = { token, nickname: tidySpaces(nickname), joined: false };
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
      <Title>{text.join.title}</Title>
      <p>{text.join.room(pin)}</p>
      <form onSubmit={(event) => void join(event)}>
        <Field>
          {text.join.nickname}
          <input
            required
            maxLength={MAX_NICKNAME_CHARACTERS}
            autoComplete="nickname"
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
          />
        </Field>
        <Button type="submit" disabled={busy || !nickname.trim()}>
          {busy ? text.join.joining : text.join.join}
        </Button>
      </form>
      {error && <ErrorNotice>{text.error(error)}</ErrorNotice>}
      {error === "ROOM_NOT_FOUND" && (
        <Button onClick={() => navigate("/")}>{text.join.enterAgain}</Button>
      )}
    </Page>
  );
}

type RoomProps = { pin: string; session: GuestSession; onLeave: () => void };

function Room({ pin, session, onLeave }: RoomProps) {
  const { snapshot, online, closed, send, serverNow } = useRoom<View>(session.token);

  if (closed) {
    return (
      <Page>
        <ErrorNotice>{text.error(closed)}</ErrorNotice>
        <Button
          onClick={() => {
            clearGuest(pin);
            onLeave();
          }}
        >
          {text.join.joinAgain}
        </Button>
      </Page>
    );
  }
  if (!snapshot) {
    return (
      <Page>
        <StatusNotice>{text.connecting}</StatusNotice>
      </Page>
    );
  }

  return (
    <Page>
      {!online && <StatusNotice>{text.reconnecting}</StatusNotice>}
      <GuestView snapshot={snapshot} send={send} serverNow={serverNow} />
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
        <ErrorNotice>{text.error("ROOM_NOT_FOUND")}</ErrorNotice>
        <Button onClick={() => navigate("/")}>{text.join.enterAgain}</Button>
      </Page>
    );
  }
  return session ? (
    <Room pin={pin} session={session} onLeave={() => setSession(null)} />
  ) : (
    <JoinForm pin={pin} onJoined={setSession} />
  );
}
