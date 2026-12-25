import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import styled from "styled-components";
import type { View } from "../../modules/games/fishbowl/view.ts";
import {
  Button,
  Card,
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

const QrFrame = styled.div`
  max-width: 18rem;
  padding: 1rem;
  border-radius: 0.5rem;
  background-color: #ffffff;

  svg {
    display: block;
    width: 100%;
    height: auto;
  }
`;

const Pin = styled.p`
  margin: 0.5rem 0;
  font-size: 2.75rem;
  font-weight: 700;
  letter-spacing: 0.15em;
  line-height: 1.2;
`;

function JoinCard({ pin }: { pin: string }) {
  const joinUrl = `${window.location.origin}/r/${pin}`;
  return (
    <Card>
      <h2>{text.host.scan}</h2>
      <QrFrame>
        <QRCodeSVG
          value={joinUrl}
          size={256}
          marginSize={2}
          title={text.host.qrCode(pin)}
        />
      </QrFrame>
      <div>{text.host.orEnter}</div>
      <Pin>{pin}</Pin>
      <small>{joinUrl}</small>
      {["localhost", "127.0.0.1"].includes(window.location.hostname) && (
        <ErrorNotice>
          {text.host.localhostWarning}
        </ErrorNotice>
      )}
    </Card>
  );
}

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
