import { useState } from "react";
import { createGlobalStyle } from "styled-components";
import type { View } from "../../modules/games/fishbowl/view.ts";
import { JoinCard } from "../components/JoinCard.tsx";
import {
  Button,
  ErrorNotice,
  Page,
  StatusNotice,
} from "../components/ui.tsx";
import { HostView } from "../games/fishbowl/HostView.tsx";
import { KeepAwake } from "../components/KeepAwake.tsx";
import { startNextMatch } from "../lib/api.ts";
import { navigate } from "../lib/router.ts";
import { clearHost, readHost } from "../lib/session.ts";
import { useRoom } from "../lib/useRoom.ts";
import { text } from "../text.ts";

/**
 * This page usually fills a TV. Everything is sized in rem, so this alone
 * makes it readable from afar.
 */
const LargeText = createGlobalStyle`
  html { font-size: clamp(16px, min(1.45vw, 2.4vh), 48px); }
`;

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
    <Page wide>
      <LargeText />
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
      <KeepAwake />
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
