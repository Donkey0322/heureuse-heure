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
import { navigate } from "../lib/router.ts";
import { clearHost, readHost } from "../lib/session.ts";
import { useRoom } from "../lib/useRoom.ts";
import { messageFor } from "../messages.ts";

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
      <h2>掃碼加入</h2>
      <QrFrame>
        <QRCodeSVG
          value={joinUrl}
          size={256}
          marginSize={2}
          title={`加入房間 ${pin} 的 QR code`}
        />
      </QrFrame>
      <div>或在首頁輸入房號</div>
      <Pin>{pin}</Pin>
      <small>{joinUrl}</small>
      {["localhost", "127.0.0.1"].includes(window.location.hostname) && (
        <ErrorNotice>
          你用 localhost 開啟，手機掃碼會連不上。請改用這台電腦的區網網址。
        </ErrorNotice>
      )}
    </Card>
  );
}

function Room({ token }: { token: string }) {
  const { snapshot, online, closed, send } = useRoom<View>(token);

  if (closed) {
    return (
      <Page>
        <ErrorNotice>{messageFor(closed)}</ErrorNotice>
        <Button
          onClick={() => {
            clearHost();
            navigate("/");
          }}
        >
          回首頁
        </Button>
      </Page>
    );
  }
  if (!snapshot) {
    return (
      <Page>
        <StatusNotice>連線中…</StatusNotice>
      </Page>
    );
  }

  return (
    <Page>
      {!online && <StatusNotice>連線中斷，正在重新連線…</StatusNotice>}
      <HostView
        snapshot={snapshot}
        send={send}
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
        <ErrorNotice>這台裝置沒有開著的房間。</ErrorNotice>
        <Button onClick={() => navigate("/")}>回首頁</Button>
      </Page>
    );
  }
  return <Room token={session.token} />;
}
