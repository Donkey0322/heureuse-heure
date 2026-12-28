import { useState } from "react";
import styled, { createGlobalStyle } from "styled-components";

import type { ErrorCode } from "@/types/protocol.ts";
import type { FormEvent } from "react";

import { catalog } from "@/constants/catalog.ts";

import { Corner } from "@/app/components/RoomMenu.tsx";
import {
  Button,
  Card,
  ErrorNotice,
  Field,
  Friends,
  Page,
  Title,
} from "@/app/components/ui.tsx";
import { errorCodeOf, findRoom } from "@/app/lib/api.ts";
import { behindCurtainIfAsleep, LeftError } from "@/app/lib/curtain.ts";
import { enterRoom, navigate } from "@/app/lib/router.ts";
import {
  readGuest,
  readLatestGuest,
  readLatestHost,
} from "@/app/lib/session.ts";
import { text } from "@/app/text.ts";

/** Grows with the screen, but never so much that the page has to scroll. */
const ScreenSize = createGlobalStyle`
  html { font-size: clamp(16px, min(1.2vw, 1.95vh), 40px); }
`;

const Logo = styled.img`
  display: block;
  width: min(68%, 31rem, 53vh);
  margin: auto;
`;

const JoinForm = styled(Friends)`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  --friend-size: min(21vw, 17rem, 35vh);
  width: min(39rem, 65%);
  &::before,
  &::after {
    bottom: -55%;
  }
  &::before {
    right: 92%;
  }
  &::after {
    left: 92%;
  }
  @media (max-width: 48rem) {
    width: 100%;
    &::before,
    &::after {
      bottom: 78%;
      width: 24%;
    }
    &::before {
      right: 80%;
    }
    &::after {
      left: 80%;
    }
  }
  margin: 1rem auto 1.5rem;
  @media (max-width: 34rem) {
    margin-bottom: 1.1rem;
  }
  padding: 0.8rem;
  border: var(--edge);
  border-radius: 1.6rem;
  box-shadow: var(--lift);
  background: #fffdf6;

  label {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    white-space: nowrap;
    margin: 0;
  }
  input {
    margin: 0;
    text-align: center;
    letter-spacing: 0.1em;
  }
  input[aria-invalid="true"] {
    border-color: #ad1d53;
  }
  button {
    background: var(--berry);
  }
  @media (max-width: 34rem) {
    label {
      font-size: 0.95rem;
      gap: 0.25rem;
    }
    input {
      padding: 0.25rem;
      letter-spacing: normal;
    }
    button {
      padding: 0.5rem;
    }
  }
`;

const Refused = styled.div`
  width: fit-content;
  max-width: 100%;
  margin: -0.5rem auto 1rem;
  p {
    margin: 0;
  }
`;

const Games = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
  &:has(> :nth-child(3)) {
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
  }
  gap: 1.6rem;
  max-width: min(82rem, max(68rem, 153vh));
  margin: auto;
  @media (max-width: 34rem) {
    gap: 1.1rem;
  }
`;

const Game = styled(Card)<{ $quiz: boolean }>`
  overflow: hidden;
  padding: 0;
  border-width: 4px;
  border-radius: 1.8rem;
  box-shadow: 0 0.45rem var(--ink);

  @media (hover: hover) {
    transition: transform 0.2s ease;
    &:hover {
      transform: translateY(-4px);
    }
  }
  &::before {
    content: "";
    display: block;
    aspect-ratio: 2.02;
    background: url(/covers.webp) center
      ${({ $quiz }) => ($quiz ? "bottom" : "top")} / 100% auto;
    border-bottom: var(--edge);
  }
  header {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
    padding: 1rem;
  }
  h2 {
    margin: 0;
    font-size: clamp(1.6rem, 3vw, 2.5rem);
  }
  strong {
    background: var(--lilac);
    padding: 0.4rem 0.75rem;
    border-radius: 2rem;
  }
  button {
    padding-inline: 0.85rem;
  }
  @media (max-width: 34rem) {
    header {
      padding: 0.65rem 0.8rem;
    }
    &::before {
      aspect-ratio: 2.85;
    }
  }
  @media (min-width: 48rem) and (max-height: 820px) {
    &::before {
      aspect-ratio: 2.25;
    }
  }
  @media (min-width: 48rem) and (max-height: 740px) {
    &::before {
      aspect-ratio: 2.6;
    }
  }
`;

const About = styled.div`
  padding: 0 1rem 1rem;
  font-size: 1rem;

  /* The next page shows the whole description. */
  p {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    margin: 0 0 0.5rem;
  }
  div {
    font-weight: 600;
  }
  @media (max-width: 34rem) {
    padding: 0 0.8rem 0.7rem;
  }
`;

const Return = styled(Corner)`
  @media (max-width: 47.99rem) {
    margin: 0 auto 1.3rem;
  }
`;

/** The way back for someone who left a room that is still open. */
function ReturnToRoom() {
  const [hosted] = useState(readLatestHost);
  const [joined] = useState(readLatestGuest);
  const pin = hosted ?? joined;
  if (!pin) return null;
  return (
    <Return>
      <Button onClick={() => enterRoom(`/${hosted ? "host" : "r"}/${pin}`)}>
        {text.home.returnTo(pin)}
      </Button>
    </Return>
  );
}

export function Home() {
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);

  const join = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      // Someone who is in already may return, even to a full room.
      if (readGuest(pin)?.joined) return enterRoom(`/r/${pin}`);
      await behindCurtainIfAsleep(() => findRoom(pin));
      navigate(`/r/${pin}`);
    } catch (caught) {
      if (!(caught instanceof LeftError)) setError(errorCodeOf(caught));
      setBusy(false);
    }
  };

  return (
    <Page wide>
      <ScreenSize />
      <Title>
        <Logo src="/wordmark.webp" alt={text.brand} />
      </Title>
      <JoinForm as="form" onSubmit={(event: FormEvent) => void join(event)}>
        <Field>
          {text.home.roomCode}
          <input
            required
            inputMode="numeric"
            autoComplete="off"
            pattern="[0-9]{6}"
            maxLength={6}
            title={text.home.roomCodeHint}
            placeholder={text.home.roomCodeHint}
            readOnly={busy}
            aria-invalid={error === "ROOM_NOT_FOUND"}
            value={pin}
            onChange={(event) => {
              setPin(event.target.value.replace(/\D/g, ""));
              setError(null);
            }}
          />
        </Field>
        <Button type="submit" disabled={busy}>
          {busy ? text.home.checking : text.home.join}
        </Button>
      </JoinForm>
      {error && (
        <Refused>
          <ErrorNotice>{text.error(error)}</ErrorNotice>
        </Refused>
      )}
      <ReturnToRoom />
      <Games>
        {catalog.map((game) => (
          <Game key={game.id} $quiz={game.id === "picture-quiz"}>
            <header>
              <h2>{game.title}</h2>
              {game.available ? (
                <Button onClick={() => navigate(`/new/${game.id}`)}>
                  {text.home.open}
                </Button>
              ) : (
                <strong>{text.home.comingSoon}</strong>
              )}
            </header>
            <About>
              <p>{game.description}</p>
              <div>
                {text.home.players}: {game.players}
              </div>
            </About>
          </Game>
        ))}
      </Games>
    </Page>
  );
}
