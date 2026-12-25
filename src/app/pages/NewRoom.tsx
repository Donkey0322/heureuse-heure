import { useState } from "react";
import { catalog } from "../../constants/catalog.ts";
import type { Settings } from "../../modules/games/fishbowl/commands.ts";
import type { ErrorCode } from "../../types/protocol.ts";
import {
  Button,
  Card,
  Columns,
  ErrorNotice,
  Page,
  Title,
} from "../components/ui.tsx";
import { SettingsForm } from "../games/fishbowl/SettingsForm.tsx";
import { createRoom, errorCodeOf } from "../lib/api.ts";
import { navigate } from "../lib/router.ts";
import { newToken, readHost, saveHost } from "../lib/session.ts";
import { messageFor } from "../messages.ts";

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

  if (!game) {
    return (
      <Page>
        <ErrorNotice>{messageFor("GAME_UNAVAILABLE")}</ErrorNotice>
        <Button onClick={() => navigate("/")}>回首頁</Button>
      </Page>
    );
  }

  return (
    <Page>
      <Title>{game.title}</Title>
      <p>{game.description}</p>
      {hasRoom && (
        <p>
          你有一個開著的房間。開新房間後，就不能再管理舊的。{" "}
          <Button onClick={() => navigate("/host")}>回到原本的房間</Button>
        </p>
      )}
      <Columns>
        <Card>
          <h2>遊戲設定</h2>
          <SettingsForm
            submitLabel={busy ? "開房中…" : "開房間"}
            busy={busy}
            onSubmit={(settings) => void create(settings)}
          />
          {error && <ErrorNotice>{messageFor(error)}</ErrorNotice>}
        </Card>
      </Columns>
    </Page>
  );
}
