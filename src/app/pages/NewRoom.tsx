import { useState } from "react";
import styled from "styled-components";

import type { Settings } from "@/modules/games/fishbowl/commands.ts";
import type { ErrorCode } from "@/types/protocol.ts";

import { catalog } from "@/constants/catalog.ts";

import { Problem } from "@/app/components/Scenes.tsx";
import {
  Button,
  Card,
  Columns,
  ErrorNotice,
  LargeText,
  Page,
  Title,
} from "@/app/components/ui.tsx";
import { SettingsForm } from "@/app/games/fishbowl/SettingsForm.tsx";
import { createRoom, errorCodeOf } from "@/app/lib/api.ts";
import { behindCurtain } from "@/app/lib/curtain.ts";
import { enterRoom } from "@/app/lib/router.ts";
import {
  readLatestHost,
  saveHost,
  tokenForNewRoom,
} from "@/app/lib/session.ts";
import { text } from "@/app/text.ts";

const LastRoom = styled(Button)`
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.35rem 0.8rem;
  background: var(--lilac);
  font-size: 1rem;
  text-align: left;
  font-weight: 600;
  &::before {
    content: "";
    background: url(/friends.webp) left center / 200% auto no-repeat;
    flex: 0 0 2.7rem;
    aspect-ratio: 1;
  }
  span {
    margin-left: auto;
    white-space: nowrap;
    font-weight: 700;
  }
  @media (max-width: 23rem) {
    font-size: 0.9rem;
    padding: 0.4rem;
    gap: 0.3rem;
  }
`;

export function NewRoom({ gameId }: { gameId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [latest] = useState(readLatestHost);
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

  if (!game) return <Problem message={text.error("GAME_UNAVAILABLE")} />;

  return (
    <Page>
      <LargeText />
      <Title>{game.title}</Title>
      <p>{game.description}</p>
      <p style={{ textAlign: "center" }}>
        {text.newRoom.equipment}: {game.equipment}
      </p>
      {latest && (
        <LastRoom
          disabled={busy}
          aria-label={text.home.returnTo(latest)}
          onClick={() => enterRoom(`/host/${latest}`)}
        >
          {text.newRoom.existing(latest)}
          <span>{text.newRoom.returnToRoom} →</span>
        </LastRoom>
      )}
      <Columns>
        <Card>
          <h2>{text.settings.title}</h2>
          <SettingsForm
            submitLabel={text.newRoom.open}
            busyLabel={text.newRoom.opening}
            busy={busy}
            onSubmit={(settings) => void create(settings)}
          />
          {error && <ErrorNotice>{text.error(error)}</ErrorNotice>}
        </Card>
      </Columns>
    </Page>
  );
}
