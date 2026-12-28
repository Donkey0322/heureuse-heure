import { useState } from "react";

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
        <p>
          {text.newRoom.existing(latest)}{" "}
          <Button onClick={() => enterRoom(`/host/${latest}`)}>
            {text.newRoom.returnToRoom}
          </Button>
        </p>
      )}
      <Columns>
        <Card>
          <h2>{text.settings.title}</h2>
          <SettingsForm
            submitLabel={busy ? text.newRoom.opening : text.newRoom.open}
            busy={busy}
            onSubmit={(settings) => void create(settings)}
          />
          {error && <ErrorNotice>{text.error(error)}</ErrorNotice>}
        </Card>
      </Columns>
    </Page>
  );
}
