import { useState } from "react";
import styled from "styled-components";

import type { Show } from "@/app/lib/useIntro.ts";
import type { Settings } from "@/modules/games/fishbowl/commands.ts";
import type { ErrorCode } from "@/types/protocol.ts";

import { catalog } from "@/constants/catalog.ts";

import { ErrorNotice } from "@/app/components/ErrorNotice.tsx";
import { LastRoom } from "@/app/components/LastRoom.tsx";
import { Card, LargeText, Page, Title } from "@/app/components/ui.tsx";
import { GameNotReady } from "@/app/components/WrongPlace.tsx";
import { SettingsForm } from "@/app/games/fishbowl/SettingsForm.tsx";
import { createRoom, errorCodeOf } from "@/app/lib/api.ts";
import { behindCurtain } from "@/app/lib/curtain.ts";
import { enterRoom } from "@/app/lib/router.ts";
import {
  readLatestHost,
  saveHost,
  tokenForNewRoom,
} from "@/app/lib/session.ts";
import { useIntro } from "@/app/lib/useIntro.ts";
import { text } from "@/app/text.ts";

/** A phone on its side has no height for one card below the other. */
const sideways = "(orientation: landscape) and (max-height: 34rem)";

const Layout = styled.div`
  display: grid;
  align-items: center;
  gap: 2rem;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  max-width: 61.25rem;
  min-height: calc(100svh - max(1rem, 3vh) - 1.5rem);
  margin: auto;
  @media (max-width: 75rem) {
    min-height: calc(100svh - 6rem);
  }
  @media (max-width: 59rem) {
    grid-template-columns: 1fr;
    align-content: center;
    gap: 1.25rem;
    max-width: 29rem;
    font-size: 1rem;
  }
  @media ${sideways} {
    grid-template-columns: minmax(0, 0.75fr) minmax(0, 1fr);
    align-content: center;
    justify-content: center;
    gap: 1.25rem;
    max-width: 44rem;
    min-height: calc(100svh - 5.6rem);
  }
`;

const Intro = styled(Card)`
  overflow: hidden;
  padding: 0 0 1.5rem;
  text-align: center;
  border-radius: 1.8rem;
  &::before {
    content: "";
    display: block;
    aspect-ratio: 2;
    background: url(/covers.webp) center top / 100% auto no-repeat;
    border-bottom: var(--edge);
    margin-bottom: 0.5rem;
  }
  h1 {
    font-size: 3.5rem;
    letter-spacing: -0.03em;
  }
  p {
    padding: 0 1rem;
  }
  strong {
    font-weight: 600;
  }
  @media (max-width: 59rem) {
    padding-bottom: 0.9rem;
    &::before {
      aspect-ratio: 2.28;
      margin-bottom: 0.25rem;
    }
    h1 {
      font-size: 2.25rem;
    }
  }
  @media ${sideways} {
    &::before {
      aspect-ratio: 2.05;
    }
    h1 {
      font-size: 2rem;
    }
    p {
      display: none;
    }
  }
`;

const Rounds = styled.ol`
  display: flex;
  justify-content: center;
  align-items: center;
  list-style: none;
  padding: 0;
  margin: 1.25rem 0 0;
  font-weight: 600;
  li {
    display: flex;
    align-items: center;
  }
  li + li::before {
    content: "→";
    margin: 0 0.4rem;
  }
  span {
    padding: 0.5rem 0.75rem;
    background: #ffd1dc;
    border-radius: 0.75rem;
  }
  li:nth-child(2) span {
    background: var(--lilac);
  }
  li:last-child span {
    background: var(--mint);
  }
  @media (max-width: 59rem) {
    font-size: clamp(0.78rem, 3.6vw, 0.95rem);
    margin-top: 0.85rem;
    li + li::before {
      margin: 0 0.2rem;
    }
    span {
      padding: 0.45rem 2vw;
    }
  }
  @media ${sideways} {
    margin-top: 0.6rem;
    font-size: 0.85rem;
    @media (max-width: 48rem) {
      display: none;
    }
    span {
      padding: 0.3rem 0.5rem;
    }
  }
`;

const Options = styled(Card)`
  padding: 1.75rem;
  border-radius: 1.8rem;
  h2 {
    font-size: 2.1rem;
  }
  button[type="submit"] {
    width: 100%;
    font-size: 1.5rem;
    padding: 0.8rem;
  }
  @media (max-width: 59rem) {
    padding: 1rem;
    h2 {
      font-size: 1.55rem;
    }
    button[type="submit"] {
      font-size: 1.3rem;
      padding: 0.55rem;
    }
  }
  @media ${sideways} {
    padding: 0.7rem 1rem 0.9rem;
    h2 {
      margin: 0;
      font-size: 1.4rem;
    }
    /* The settings. */
    form > :has(input) {
      margin: 0.35rem 0;
    }
  }
`;

const Equipment = styled.div`
  border-top: 2px dashed #e2d4cc;
  padding: 1rem 0;
  text-align: center;
  font-size: 1rem;
  @media (max-width: 59rem) {
    font-size: 0.88rem;
    padding: 0.65rem 0;
  }
  @media ${sideways} {
    padding: 0.4rem 0 0.5rem;
  }
`;

const Return = styled(LastRoom)`
  && {
    width: 100%;
    margin-bottom: 1.25rem;
    @media (max-width: 59rem) {
      margin-bottom: 1rem;
    }
    @media ${sideways} {
      margin-bottom: 0.6rem;
    }
  }
`;

/** The cards jump in one after the other, and then the rounds in their order. */
function intro(root: HTMLElement, show: Show) {
  const [about, setup] = root.children;
  const cards = [about!, ...setup!.children];
  cards.forEach((card, i) => {
    const tilt = i === 0 ? -1 : 1;
    show(
      card,
      60 + i * 110,
      525,
      `translateY(4rem) rotate(${tilt * 5}deg) scale(.89)`,
      `translateY(-5px) rotate(${tilt * -0.65}deg)`
    );
  });
  root.querySelectorAll("li").forEach((round, i) => {
    show(
      round,
      400 + i * 100,
      380,
      "translateY(60%) scale(.4)",
      "translateY(-8%) scale(1.1)"
    );
  });
}

export function NewRoom({ gameId }: { gameId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [latest] = useState(readLatestHost);
  const introProps = useIntro(intro);
  const game = catalog.find(({ id }) => id === gameId);

  const create = async (settings: Settings) => {
    setBusy(true);
    setError(null);
    const token = tokenForNewRoom();
    try {
      const pin = await behindCurtain(async () => {
        const room = await createRoom({ gameId, settings, hostToken: token });
        saveHost(room.pin, { token });
        return room.pin;
      });
      enterRoom(`/host/${pin}`);
    } catch (caught) {
      setError(errorCodeOf(caught));
      setBusy(false);
    }
  };

  if (!game?.available) return <GameNotReady />;

  return (
    <Page wide leave>
      <LargeText />
      <Layout {...introProps}>
        <Intro>
          <Title>{text.games[game.id].title}</Title>
          <strong>{text.games[game.id].players}</strong>
          <p>{text.newRoom.description}</p>
          <Rounds>
            {text.rounds.map(({ name }) => (
              <li key={name}>
                <span>{name}</span>
              </li>
            ))}
          </Rounds>
        </Intro>
        <div>
          {latest && <Return pin={latest} hosted disabled={busy} />}
          <Options>
            <h2>{text.settings.title}</h2>
            <SettingsForm
              submitLabel={
                <>
                  {text.newRoom.open}
                  <span aria-hidden="true">　→</span>
                </>
              }
              busyLabel={text.newRoom.opening}
              busy={busy}
              onSubmit={(settings) => void create(settings)}
            >
              <Equipment>{text.newRoom.equipment}</Equipment>
            </SettingsForm>
            {error && <ErrorNotice {...text.error(error)} />}
          </Options>
        </div>
      </Layout>
    </Page>
  );
}
