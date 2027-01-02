import { useEffect, useState } from "react";
import styled, { css } from "styled-components";

import type { GuestSession } from "@/app/lib/session.ts";
import type { ErrorCode } from "@/types/protocol.ts";
import type { FormEvent } from "react";

import { MAX_NICKNAME_CHARACTERS } from "@/constants/room.ts";
import { tidySpaces } from "@/utils/text.ts";

import { ErrorNotice } from "@/app/components/ErrorNotice.tsx";
import { RoomCode } from "@/app/components/RoomCode.tsx";
import { NameCard, Place, Television } from "@/app/components/Television.tsx";
import { Arrow, Button, Page } from "@/app/components/ui.tsx";
import { errorCodeOf, findRoom, joinRoom } from "@/app/lib/api.ts";
import { behindCurtain, behindCurtainIfAsleep } from "@/app/lib/curtain.ts";
import { enterRoom } from "@/app/lib/router.ts";
import {
  clearGuest,
  isPin,
  newToken,
  readGuest,
  saveGuest,
} from "@/app/lib/session.ts";
import { useAboveKeyboard } from "@/app/lib/useAboveKeyboard.ts";
import { text } from "@/app/text.ts";

const Layout = styled.div`
  max-width: 24rem;
  margin: 0 auto;
  padding: 0 0.5rem;
  text-align: center;
  &:focus-within {
    --peek: 1.8s;
  }

  /* On its side, a phone has the room beside the television. */
  @media (orientation: landscape) and (max-height: 34rem) {
    display: grid;
    grid-template-columns: minmax(0, 19rem) minmax(0, 21rem);
    align-items: center;
    justify-content: center;
    gap: clamp(1.25rem, 5vw, 3rem);
    max-width: none;
    min-height: calc(100svh - 5.6rem);
    padding: 0;
    > :first-child {
      width: 100%;
      margin-block: 3rem 1.1rem;
    }
  }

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
  /* Weak enough for the cell that takes the next digit to stand out. */
  .code:not(:where(:has([aria-invalid="true"]))) i {
    border-color: var(--ink);
    background: #fff;
  }
  .code:has([aria-invalid="true"]):not(:focus-within) i {
    border-color: #ad1d53;
  }
  @media (orientation: landscape) and (max-height: 34rem) {
    form > * {
      margin-top: 0.7rem;
    }
    #nickname,
    .code i {
      height: 3.1rem;
    }
    button[type="submit"] {
      min-height: 3.2rem;
    }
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

type JoinProps = { pin: string; onJoined: (session: GuestSession) => void };

export function JoinForm({ pin: original, onJoined }: JoinProps) {
  // Part of a link can get lost. Then there is nothing to look up.
  const broken = !isPin(original);
  const [pin, setPin] = useState(broken ? "" : original);
  const [editing, setEditing] = useState(broken);
  const [nickname, setNickname] = useState(
    () => readGuest(pin)?.nickname ?? ""
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(
    broken ? "ROOM_NOT_FOUND" : null
  );
  const { form, room } = useAboveKeyboard(error);
  const notFound = error === "ROOM_NOT_FOUND";

  const refuse = (code: ErrorCode) => {
    if (code === "ROOM_NOT_FOUND") setEditing(true);
    setError(code);
  };

  // A link can be old, so check it before anyone types a nickname.
  useEffect(() => {
    if (broken) return;
    let left = false;
    behindCurtainIfAsleep(() => findRoom(original)).catch((caught: unknown) => {
      if (!left) refuse(errorCodeOf(caught));
    });
    return () => void (left = true);
  }, [original, broken]);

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
    <Page wide>
      <Layout style={{ paddingBottom: room }}>
        <Television friends={!editing}>
          {/* What the big screen will show, so that people know where to look. */}
          {notFound ? (
            <img src="/puzzled.webp" alt="" />
          ) : (
            <>
              <p>
                {text.join.place} <b>{pin}</b>
              </p>
              <Place aria-hidden="true">
                <NameCard nickname={tidySpaces(nickname)} />
              </Place>
            </>
          )}
        </Television>
        <div>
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
          {error && !notFound && <ErrorNotice {...text.error(error)} />}
          <form ref={form} onSubmit={(event) => void join(event)}>
            {editing && (
              <RoomCode
                pin={pin}
                busy={busy}
                invalid={notFound && pin !== ""}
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
        </div>
      </Layout>
    </Page>
  );
}
