import { useEffect, useState } from "react";
import styled from "styled-components";

import type { GuestSession } from "@/app/lib/session.ts";
import type { View } from "@/modules/games/fishbowl/view.ts";
import type { ErrorCode } from "@/types/protocol.ts";
import type { FormEvent } from "react";

import { MAX_NICKNAME_CHARACTERS } from "@/constants/room.ts";
import { tidySpaces } from "@/utils/text.ts";

import { HomeButton } from "@/app/components/RoomMenu.tsx";
import {
  Connecting,
  Problem,
  Puppy,
  RoomConnection,
} from "@/app/components/Scenes.tsx";
import {
  Button,
  ErrorNotice,
  Field,
  Page,
  Title,
} from "@/app/components/ui.tsx";
import { GuestView } from "@/app/games/fishbowl/GuestView.tsx";
import { errorCodeOf, findRoom, joinRoom } from "@/app/lib/api.ts";
import { behindCurtain, behindCurtainIfAsleep } from "@/app/lib/curtain.ts";
import { enterRoom, navigate } from "@/app/lib/router.ts";
import {
  clearGuest,
  newToken,
  readGuest,
  saveGuest,
} from "@/app/lib/session.ts";
import { useRoom } from "@/app/lib/useRoom.ts";
import { text } from "@/app/text.ts";

const Retry = styled.div`
  max-width: 25rem;
  margin: auto;
  button {
    display: block;
    margin: auto;
  }
  input[aria-invalid="true"] {
    border-color: #ad1d53;
  }
`;

type JoinProps = { pin: string; onJoined: (session: GuestSession) => void };

function JoinForm({ pin: original, onJoined }: JoinProps) {
  const [pin, setPin] = useState(original);
  const [editing, setEditing] = useState(false);
  const [nickname, setNickname] = useState(
    () => readGuest(pin)?.nickname ?? ""
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);

  const refuse = (code: ErrorCode) => {
    if (code === "ROOM_NOT_FOUND") setEditing(true);
    setError(code);
  };

  // A link can be old, so check it before anyone types a nickname.
  useEffect(() => {
    let left = false;
    behindCurtainIfAsleep(() => findRoom(original)).catch((caught: unknown) => {
      if (!left) refuse(errorCodeOf(caught));
    });
    return () => void (left = true);
  }, [original]);

  const join = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    if (pin !== original && readGuest(pin)?.joined) {
      enterRoom(`/r/${pin}`);
      return;
    }
    // Reuse the token of an attempt whose answer was lost.
    const token = readGuest(pin)?.token ?? newToken();
    const session = { token, nickname: tidySpaces(nickname), joined: false };
    saveGuest(pin, session);
    try {
      const joined = { ...session, joined: true };
      await behindCurtain(async () => {
        await joinRoom({ pin, nickname: session.nickname, token });
        saveGuest(pin, joined);
      });
      if (pin === original) onJoined(joined);
      else enterRoom(`/r/${pin}`);
    } catch (caught) {
      const code = errorCodeOf(caught);
      // The token belongs to an older room that had the same PIN.
      if (code === "FORBIDDEN") clearGuest(pin);
      refuse(code === "FORBIDDEN" ? "UNAUTHENTICATED" : code);
      setBusy(false);
    }
  };

  return (
    <Page>
      <Retry>
        <Title>{text.join.title}</Title>
        {!editing && <p>{text.join.room(pin)}</p>}
        {editing && <Puppy />}
        {error === "ROOM_NOT_FOUND" ? (
          <ErrorNotice>
            <span>
              <strong>{text.join.notFound}</strong>
              <br />
              {text.join.hint}
            </span>
          </ErrorNotice>
        ) : (
          error && <ErrorNotice>{text.error(error)}</ErrorNotice>
        )}
        <form onSubmit={(event) => void join(event)}>
          {editing && (
            <Field>
              {text.home.roomCode}
              <input
                required
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                disabled={busy}
                aria-invalid={error === "ROOM_NOT_FOUND"}
                value={pin}
                onChange={(event) => {
                  setPin(event.target.value.replace(/\D/g, ""));
                  setError(null);
                }}
              />
            </Field>
          )}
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
            {busy
              ? text.join.joining
              : editing
                ? text.join.retry
                : text.join.join}
          </Button>
        </form>
      </Retry>
    </Page>
  );
}

type RoomProps = { pin: string; session: GuestSession; onLeave: () => void };

function Room({ pin, session, onLeave }: RoomProps) {
  const { snapshot, online, closed, send, serverNow } = useRoom<View>(
    session.token
  );

  if (closed) {
    return (
      <Problem message={text.error(closed)}>
        <Button
          onClick={() => {
            clearGuest(pin);
            if (closed === "ROOM_EXPIRED") navigate("/");
            else onLeave();
          }}
        >
          {closed === "ROOM_EXPIRED" ? text.backHome : text.join.joinAgain}
        </Button>
      </Problem>
    );
  }
  if (!snapshot) {
    return (
      <Page>
        <Connecting />
      </Page>
    );
  }

  return (
    <Page wide={snapshot.view.phase === "FINISHED"}>
      <RoomConnection
        online={online}
        playing={snapshot.view.phase === "ACTIVE"}
      >
        <GuestView snapshot={snapshot} send={send} serverNow={serverNow} />
      </RoomConnection>
      {/* Out of reach of a clue giver's hurried thumb. */}
      {!snapshot.view.secret && <HomeButton />}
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
      <Problem message={text.error("ROOM_NOT_FOUND")}>
        <Button onClick={() => navigate("/")}>{text.join.enterAgain}</Button>
      </Problem>
    );
  }
  return session ? (
    <Room pin={pin} session={session} onLeave={() => setSession(null)} />
  ) : (
    <JoinForm pin={pin} onJoined={setSession} />
  );
}
