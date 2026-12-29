import { useEffect, useState } from "react";

import type { View } from "@/modules/games/fishbowl/view.ts";

import { CloseRoom } from "@/app/components/CloseRoom.tsx";
import { JoinCard } from "@/app/components/JoinCard.tsx";
import { KeepAwake } from "@/app/components/KeepAwake.tsx";
import { RoomConnection } from "@/app/components/RoomConnection.tsx";
import { RoomEnded } from "@/app/components/RoomEnded.tsx";
import { Connecting } from "@/app/components/Scenes.tsx";
import { Button, LargeText, Page } from "@/app/components/ui.tsx";
import {
  HostOnly,
  NoOpenRoom,
  PageNotFound,
} from "@/app/components/WrongPlace.tsx";
import { HostView } from "@/app/games/fishbowl/HostView.tsx";
import { removePlayer, startNextMatch } from "@/app/lib/api.ts";
import { navigate, redirect } from "@/app/lib/router.ts";
import {
  clearHost,
  isPin,
  readHost,
  readLatestHost,
} from "@/app/lib/session.ts";
import { useRoom } from "@/app/lib/useRoom.ts";
import { text } from "@/app/text.ts";

function Room({ pin, token }: { pin: string; token: string }) {
  const { snapshot, online, closed, send, serverNow } = useRoom<View>(token);

  const leave = (path: string) => {
    clearHost(pin);
    navigate(path);
  };
  if (closed) {
    return (
      <RoomEnded reason={closed}>
        <Button onClick={() => leave("/new/fishbowl")}>
          {text.ended.newRoom}
        </Button>
        <Button onClick={() => leave("/")}>{text.backHome}</Button>
      </RoomEnded>
    );
  }
  if (!snapshot) {
    return (
      <Page bare>
        <LargeText />
        <Connecting />
      </Page>
    );
  }

  return (
    <Page wide action={<CloseRoom pin={pin} token={token} />}>
      <LargeText />
      <RoomConnection
        online={online}
        playing={snapshot.view.phase === "ACTIVE"}
        comfort={text.host.safe}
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
          removePlayer={(participantId) =>
            removePlayer({ token, participantId })
          }
        />
      </RoomConnection>
      <KeepAwake />
    </Page>
  );
}

/** The PIN only names the room. Managing it takes the token in this browser. */
export function HostRoom({ pin }: { pin: string }) {
  const [session] = useState(() => readHost(pin));
  if (session) return <Room pin={pin} token={session.token} />;
  return isPin(pin) ? <HostOnly pin={pin} /> : <PageNotFound />;
}

/** Leads from the short address to the room that this browser opened last. */
export function LatestHostRoom() {
  const [pin] = useState(readLatestHost);
  useEffect(() => {
    if (pin) redirect(`/host/${pin}`);
  }, [pin]);
  return pin ? null : <NoOpenRoom />;
}
