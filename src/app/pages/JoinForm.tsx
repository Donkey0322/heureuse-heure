import { useEffect, useState } from "react";
import styled, { css, keyframes } from "styled-components";

import type { GuestSession } from "@/app/lib/session.ts";
import type { ErrorCode } from "@/types/protocol.ts";
import type { FormEvent } from "react";

import { MAX_NICKNAME_CHARACTERS } from "@/constants/room.ts";
import { tidySpaces, widthOf } from "@/utils/text.ts";

import { RoomCode } from "@/app/components/RoomCode.tsx";
import { Arrow, Button, ErrorNotice, Page } from "@/app/components/ui.tsx";
import { errorCodeOf, findRoom, joinRoom } from "@/app/lib/api.ts";
import { behindCurtain, behindCurtainIfAsleep } from "@/app/lib/curtain.ts";
import { enterRoom } from "@/app/lib/router.ts";
import {
  clearGuest,
  newToken,
  readGuest,
  saveGuest,
} from "@/app/lib/session.ts";
import { useAboveKeyboard } from "@/app/lib/useAboveKeyboard.ts";
import { text } from "@/app/text.ts";

const peek = keyframes`
  0%, 66%, 100% { transform: rotate(0); }
  76%, 86% { transform: rotate(-7deg) translateY(-0.3rem); }
`;
const pop = keyframes`
  from { transform: scale(0.6) rotate(6deg); }
  60% { transform: scale(1.1) rotate(-2deg); }
`;

const Layout = styled.div`
  max-width: 24rem;
  margin: 0 auto;
  padding: 0 0.5rem;
  text-align: center;

  h1 {
    margin: 0;
    font-size: clamp(1.7rem, 8.4vw, 2.05rem);
    line-height: 1.15;
  }
  h1 + p {
    margin: 0.3rem 0 0;
  }
  form > * {
    margin-top: 0.9rem;
  }
  label {
    display: block;
    margin: 1rem 0.15rem -0.55rem;
    text-align: left;
    font-size: 1rem;
    font-weight: 600;
  }
  #nickname {
    display: block;
    width: 100%;
    height: 3.9rem;
    padding: 0 0.75rem;
    border: var(--edge);
    border-radius: 1.05rem;
    background: #fff;
    color: var(--ink);
    font: inherit;
    font-size: 1.6rem;
    font-weight: 600;
    text-align: center;
  }
  #nickname::placeholder {
    color: #76596e;
    font-size: 1.25rem;
    font-weight: 500;
    opacity: 1;
  }
  #nickname:focus-visible {
    outline-width: 4px;
  }
  .code {
    width: 100%;
    gap: 0.45rem;
    font-weight: 700;
  }
  .code i {
    height: 3.6rem;
    border-width: var(--edge-width);
    border-radius: 0.85rem;
    font-size: 1.75rem;
  }
  .code:has([aria-invalid="true"]):not(:focus-within) i {
    border-color: #ad1d53;
  }
`;

const HiddenLabel = styled.label<{ $hidden: boolean }>`
  ${({ $hidden }) =>
    $hidden &&
    css`
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    `}
`;

const Join = styled(Button)`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  width: 100%;
  min-height: 3.75rem;
  border-radius: 1.1rem;
  font-size: 1.4rem;
  &:enabled {
    background: var(--berry);
  }
  svg {
    width: 1.5rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.4;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
`;

const Television = styled.div<{ $friends: boolean }>`
  position: relative;
  max-width: 19rem;
  height: clamp(7.75rem, 21svh, 10.75rem);
  /* Leaves room above for the friends, and below for the feet. */
  margin: ${({ $friends }) => ($friends ? "min(5.2rem, 9svh)" : "1.5rem")} auto
    2.4rem;
  padding: 0.6rem;
  border: var(--edge);
  border-radius: 1.6rem;
  background: var(--lilac);
  box-shadow: 0 0.3rem var(--ink);

  /* The feet. */
  &::before,
  &::after {
    content: "";
    position: absolute;
    top: 100%;
    margin-top: 0.4rem;
    width: 2.1rem;
    height: 0.75rem;
    border-radius: 0 0 0.55rem 0.55rem;
    background: var(--ink);
  }
  &::before {
    left: 17%;
  }
  &::after {
    right: 17%;
  }
`;

const Screen = styled.div`
  height: 100%;
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 0.5rem;
  overflow: hidden;
  border: var(--edge);
  border-radius: 1.05rem;
  background: #fff8e9 url(/waves.svg) center / 100% 100%;
  p {
    margin: 0;
    font-size: 0.95rem;
    font-weight: 600;
  }
  b {
    letter-spacing: 0.09em;
  }
  img {
    height: clamp(5rem, 14.5svh, 7.3rem);
  }
`;

const Friend = styled.i<{ $right?: boolean }>`
  position: absolute;
  bottom: calc(100% - 1.6rem);
  ${({ $right }) => ($right ? "right" : "left")}: 7%;
  width: 7rem;
  aspect-ratio: 1;
  /* The paws rest on the television. */
  clip-path: inset(-20% -20% 21% -20%);
  pointer-events: none;
  &::before {
    content: "";
    position: absolute;
    inset: 0;
    background: url(/friends.webp)
      ${({ $right }) => ($right ? "right" : "left")} center / 200% auto
      no-repeat;
    transform-origin: 50% 75%;
    animation: ${peek} 6s ${({ $right }) => ($right ? "-3s" : "0s")} ease-in-out
      infinite;
  }
  ${Layout}:focus-within &::before {
    animation-duration: 1.8s;
  }
`;

const NameCard = styled.div<{ $empty: boolean }>`
  min-width: 9.4rem;
  max-width: 94%;
  padding: 0.4rem 1.1rem 0.45rem;
  overflow: hidden;
  border: var(--edge);
  border-radius: 0.95rem;
  background: var(--lemon);
  box-shadow: var(--lift);
  font-weight: 700;
  line-height: 2.3rem;
  text-overflow: ellipsis;
  white-space: nowrap;
  rotate: -3deg;
  ${({ $empty }) =>
    $empty
      ? css`
          border-style: dashed;
          border-color: #a08d98;
          background: #fffdf6;
          box-shadow: none;
          color: #76596e;
        `
      : css`
          animation: ${pop} 0.35s ease-out;
        `}
`;

/** What the big screen will show, so that people know where to look next. */
function Preview({ pin, nickname }: { pin: string; nickname: string }) {
  const name = nickname || text.join.nobody;
  return (
    <>
      <p>
        {text.join.place} <b>{pin}</b>
      </p>
      <NameCard
        aria-hidden="true"
        key={nickname ? "name" : "empty"}
        $empty={!nickname}
        style={{ fontSize: `${Math.min(1.9, 12.5 / widthOf(name))}rem` }}
      >
        {name}
      </NameCard>
    </>
  );
}

type JoinProps = { pin: string; onJoined: (session: GuestSession) => void };

export function JoinForm({ pin: original, onJoined }: JoinProps) {
  const [pin, setPin] = useState(original);
  const [editing, setEditing] = useState(false);
  const [nickname, setNickname] = useState(
    () => readGuest(pin)?.nickname ?? ""
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);
  const { form, room } = useAboveKeyboard(error);
  const notFound = error === "ROOM_NOT_FOUND";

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
      <Layout style={{ paddingBottom: room }}>
        <Television $friends={!editing}>
          {!editing && (
            <>
              <Friend />
              <Friend $right />
            </>
          )}
          <Screen>
            {notFound ? (
              <img src="/puzzled.webp" alt="" />
            ) : (
              <Preview pin={pin} nickname={tidySpaces(nickname)} />
            )}
          </Screen>
        </Television>
        {notFound ? (
          <div role="alert" key="problem">
            <h1>{text.join.notFound}</h1>
            <p>{text.join.hint}</p>
          </div>
        ) : (
          <div key="question">
            <h1>{text.join.title}</h1>
            <p>{text.join.purpose}</p>
          </div>
        )}
        {error && !notFound && <ErrorNotice>{text.error(error)}</ErrorNotice>}
        <form ref={form} onSubmit={(event) => void join(event)}>
          {editing && (
            <RoomCode
              pin={pin}
              busy={busy}
              invalid={notFound}
              onChange={(value) => {
                setPin(value);
                setError(null);
              }}
            />
          )}
          <HiddenLabel htmlFor="nickname" $hidden={!editing}>
            {text.join.nickname}
          </HiddenLabel>
          <input
            id="nickname"
            required
            maxLength={MAX_NICKNAME_CHARACTERS}
            autoComplete="nickname"
            enterKeyHint="go"
            placeholder={text.join.nickname}
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
          />
          <Join type="submit" disabled={busy || !nickname.trim()}>
            {busy
              ? text.join.joining
              : editing
                ? text.join.retry
                : text.join.join}
            {!busy && nickname.trim() && <Arrow />}
          </Join>
        </form>
      </Layout>
    </Page>
  );
}
