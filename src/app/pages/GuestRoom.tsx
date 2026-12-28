import { useEffect, useState } from "react";

import type { GuestSession } from "@/app/lib/session.ts";
import type { View } from "@/modules/games/fishbowl/view.ts";

import { RoomConnection } from "@/app/components/RoomConnection.tsx";
import { RoomEnded } from "@/app/components/RoomEnded.tsx";
import { Connecting, Problem } from "@/app/components/Scenes.tsx";
import { Button, Page } from "@/app/components/ui.tsx";
import { GuestView } from "@/app/games/fishbowl/GuestView.tsx";
import { navigate } from "@/app/lib/router.ts";
import { clearGuest, readGuest } from "@/app/lib/session.ts";
import { useRoom } from "@/app/lib/useRoom.ts";
import { text } from "@/app/text.ts";

import { JoinForm } from "./JoinForm.tsx";

type RoomProps = { pin: string; session: GuestSession; onLeave: () => void };

function Room({ pin, session, onLeave }: RoomProps) {
  const { snapshot, online, closed, send, serverNow } = useRoom<View>(
    session.token
  );
  useEffect(() => {
    // A turn starts at once, with no time left to load its pictures.
    for (const picture of ["/cheer.webp", "/swimming-fish.webp"]) {
      new Image().src = picture;
    }
  }, []);

  if (closed) {
    return (
      <RoomEnded reason={closed}>
        <Button
          onClick={() => {
            clearGuest(pin);
            if (closed === "ROOM_EXPIRED") navigate("/");
            else onLeave();
          }}
        >
          {closed === "ROOM_EXPIRED" ? text.backHome : text.join.joinAgain}
        </Button>
      </RoomEnded>
    );
  }
  if (!snapshot) {
    return (
      <Page bare>
        <Connecting />
      </Page>
    );
  }

  const { phase, secret } = snapshot.view;
  return (
    <Page
      wide
      beside
      // Keep the way home from a clue giver's hurried thumb.
      bare={secret !== null}
    >
      <RoomConnection
        online={online}
        playing={phase === "ACTIVE"}
        title="Fishbowl"
        comfort={text.join.safe}
      >
        <GuestView snapshot={snapshot} send={send} serverNow={serverNow} />
      </RoomConnection>
    </Page>
  );
}

export function GuestRoom({ pin }: { pin: string }) {
  const [session, setSession] = useState(() => {
    const saved = readGuest(pin);
    return saved?.joined ? saved : null;
  });
  if (!/^\d{6}$/.test(pin)) {
    return (
      <Problem message={text.error("ROOM_NOT_FOUND")}>
        <Button onClick={() => navigate("/")}>{text.join.enterAgain}</Button>
      </Problem>
    );
  }
  return session ? (
    <Room pin={pin} session={session} onLeave={() => setSession(null)} />
  ) : (
    <JoinForm pin={pin} onJoined={setSession} />
  );
}
