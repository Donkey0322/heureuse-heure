import type { Snapshot } from "./participants.ts";
import type { Send } from "@/app/lib/useAction.ts";

import { GiveClues } from "./ClueGiver.tsx";
import { GuestFinal } from "./GuestFinal.tsx";
import { GuestLobby, LateGuest } from "./GuestLobby.tsx";
import { Waiting } from "./Waiting.tsx";
import { WriteNames } from "./WriteNames.tsx";

type Props = { snapshot: Snapshot; send: Send; serverNow: () => number };

function Playing({ snapshot, send, serverNow }: Props) {
  const { phase, secret, turn } = snapshot.view;
  if (turn && secret && phase === "ACTIVE") {
    return (
      <GiveClues
        key={turn.id}
        turn={turn}
        secret={secret}
        send={send}
        serverNow={serverNow}
      />
    );
  }
  return <Waiting snapshot={snapshot} send={send} serverNow={serverNow} />;
}

export function GuestView({ snapshot, send, serverNow }: Props) {
  const { me, view } = snapshot;
  if (view.phase === "LOBBY") return <GuestLobby snapshot={snapshot} />;
  if (view.phase === "FINISHED") {
    return <GuestFinal snapshot={snapshot} />;
  }
  if (view.phase === "COLLECTING") {
    if (view.teams.flat().includes(me.id)) {
      return <WriteNames snapshot={snapshot} send={send} />;
    }
    return <LateGuest snapshot={snapshot} />;
  }
  return <Playing snapshot={snapshot} send={send} serverNow={serverNow} />;
}
