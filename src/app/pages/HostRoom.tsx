import { useState } from "react";
import type { View } from "../../modules/games/fishbowl/view.ts";
import { JoinCard } from "../components/JoinCard.tsx";
import { ProjectorCard } from "../components/ProjectorCard.tsx";
import {
  Button,
  ErrorNotice,
  Page,
  StatusNotice,
} from "../components/ui.tsx";
import { HostView } from "../games/fishbowl/HostView.tsx";
import { startNextMatch } from "../lib/api.ts";
import { navigate } from "../lib/router.ts";
import { clearHost, readHost } from "../lib/session.ts";
import { useRoom } from "../lib/useRoom.ts";
import { text } from "../text.ts";

function Room({ token }: { token: string }) {
  const { snapshot, online, closed, send, serverNow } = useRoom<View>(token);

  if (closed) {
    return (
      <Page>
        <ErrorNotice>{text.error(closed)}</ErrorNotice>
        <Button
          onClick={() => {
            clearHost();
            navigate("/");
          }}
        >
          {text.backHome}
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
      <HostView
        snapshot={snapshot}
        send={send}
        serverNow={serverNow}
        playAgain={() =>
          startNextMatch({
            token,
            finishedMatchId: snapshot.matchId,
            gameId: snapshot.gameId,
            settings: snapshot.view.settings,
          })
        }
        joinCard={<JoinCard pin={snapshot.pin} />}
      />
      <ProjectorCard token={token} />
    </Page>
  );
}

export function HostRoom() {
  const [session] = useState(readHost);
  if (!session?.created) {
    return (
      <Page>
        <ErrorNotice>{text.host.noRoom}</ErrorNotice>
        <Button onClick={() => navigate("/")}>{text.backHome}</Button>
      </Page>
    );
  }
  return <Room token={session.token} />;
}
