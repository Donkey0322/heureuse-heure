import { Connection, Problem } from "../components/Scenes.tsx";
import { useState } from "react";
import { catalog } from "../../constants/catalog.ts";
import type { Settings } from "../../modules/games/fishbowl/commands.ts";
import type { ErrorCode } from "../../types/protocol.ts";
import {
  Button,
  Card,
  Columns,
  ErrorNotice,
  LargeText,
  Page,
  Title,
} from "../components/ui.tsx";
import { SettingsForm } from "../games/fishbowl/SettingsForm.tsx";
import { createRoom, errorCodeOf } from "../lib/api.ts";
import { navigate } from "../lib/router.ts";
import { newToken, readHost, saveHost } from "../lib/session.ts";
import { text } from "../text.ts";

export function NewRoom({ gameId }: { gameId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [hasRoom] = useState(() => readHost()?.created ?? false);
  const game = catalog.find(({ id }) => id === gameId);

  const create = async (settings: Settings) => {
    setBusy(true);
    setError(null);
    // An attempt whose answer was lost keeps its token, so trying again
    // returns the room it may already have opened.
    const previous = readHost();
    const token = previous && !previous.created ? previous.token : newToken();
    saveHost({ token, created: false });
    try {
      await createRoom({ gameId, settings, hostToken: token });
      saveHost({ token, created: true });
      navigate("/host");
    } catch (caught) {
      setError(errorCodeOf(caught));
      setBusy(false);
    }
  };

  if (!game) return <Problem message={text.error("GAME_UNAVAILABLE")} />;

  return (
    <Page>
      <LargeText />
      {busy && <Connection />}
      <div hidden={busy}>
        <Title>{game.title}</Title>
        <p>{game.description}</p>
        <p style={{ textAlign: "center" }}>
          {text.newRoom.equipment}: {game.equipment}
        </p>
        {hasRoom && (
          <p>
            {text.newRoom.existing}{" "}
            <Button onClick={() => navigate("/host")}>{text.newRoom.returnToRoom}</Button>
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
      </div>
    </Page>
  );
}
