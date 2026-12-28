import { useEffect, useState } from "react";

import type { View } from "../../modules/games/fishbowl/view.ts";

import { JoinCard } from "../components/JoinCard.tsx";
import { KeepAwake } from "../components/KeepAwake.tsx";
import { HostMenu } from "../components/RoomMenu.tsx";
import { Connecting, Problem, RoomConnection } from "../components/Scenes.tsx";
import { Button, LargeText, Page } from "../components/ui.tsx";
import { HostView } from "../games/fishbowl/HostView.tsx";
import { startNextMatch } from "../lib/api.ts";
import { navigate, redirect } from "../lib/router.ts";
import { clearHost, readHost, readLatestHost } from "../lib/session.ts";
import { useRoom } from "../lib/useRoom.ts";
import { text } from "../text.ts";

function Room({ pin, token }: { pin: string; token: string }) {
  const { snapshot, online, closed, send, serverNow } = useRoom<View>(token);

  if (closed) {
    return (
      <Problem message={text.error(closed)}>
        <Button
          onClick={() => {
            clearHost(pin);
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
        <Connecting />
      </Page>
    );
  }

  return (
    <Page wide>
      <LargeText />
      <RoomConnection
        online={online}
        playing={snapshot.view.phase === "ACTIVE"}
      >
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
      <HostMenu pin={pin} token={token} />
      <KeepAwake />
    </Page>
  );
}

/** The PIN only names the room. Managing it takes the token in this browser. */
export function HostRoom({ pin }: { pin: string }) {
  const [session] = useState(() => readHost(pin));
  if (!session) return <Problem message={text.host.notYours} />;
  return <Room pin={pin} token={session.token} />;
}

/** Leads from the short address to the room that this browser opened last. */
export function LatestHostRoom() {
  const [pin] = useState(readLatestHost);
  useEffect(() => {
    if (pin) redirect(`/host/${pin}`);
  }, [pin]);
  return pin ? null : <Problem message={text.host.noRoom} />;
}
