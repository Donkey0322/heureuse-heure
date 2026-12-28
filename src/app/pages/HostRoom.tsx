import { Connection, Problem, RoomConnection } from "../components/Scenes.tsx";
import { useState } from "react";
import type { View } from "../../modules/games/fishbowl/view.ts";
import { JoinCard } from "../components/JoinCard.tsx";
import { Button, LargeText, Page } from "../components/ui.tsx";
import { HostView } from "../games/fishbowl/HostView.tsx";
import { KeepAwake } from "../components/KeepAwake.tsx";
import { startNextMatch } from "../lib/api.ts";
import { navigate } from "../lib/router.ts";
import { clearHost, readHost } from "../lib/session.ts";
import { useRoom } from "../lib/useRoom.ts";
import { text } from "../text.ts";

function Room({ token }: { token: string }) {
  const { snapshot, online, closed, send, serverNow } = useRoom<View>(token);

  if (closed) {
    return (
      <Problem message={text.error(closed)}>
        <Button
          onClick={() => {
            clearHost();
            navigate("/");
          }}
        >
          {text.backHome}
        </Button>
      </Problem>
    );
  }
  if (!snapshot) {
    return (
      <Page>
        <LargeText />
        <Connection />
      </Page>
    );
  }

  return (
    <Page wide>
      <LargeText />
      <RoomConnection online={online} playing={snapshot.view.phase === "ACTIVE"}>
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
      </RoomConnection>
      <KeepAwake />
    </Page>
  );
}

export function HostRoom() {
  const [session] = useState(readHost);
  if (!session?.created) {
    return <Problem message={text.host.noRoom} />;
  }
  return <Room token={session.token} />;
}
