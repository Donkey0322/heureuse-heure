import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import styled from "styled-components";
import type { Settings } from "../../modules/games/fishbowl/commands.ts";
import type { View } from "../../modules/games/fishbowl/view.ts";
import type { ErrorCode } from "../../types/protocol.ts";
import { SettingsForm } from "../components/SettingsForm.tsx";
import {
  Button,
  Card,
  Columns,
  ErrorNotice,
  Page,
  StatusNotice,
  Title,
} from "../components/ui.tsx";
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

const Guests = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    padding: 0.25rem 0.75rem;
    border-radius: 1rem;
    background-color: #2b3d6b;
    overflow-wrap: anywhere;
  }
`;

function Room({ token }: { token: string }) {
  const { snapshot, online, closed, send } = useRoom<View>(token);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<ErrorCode | "saved" | null>(null);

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

  const { pin, participants, view } = snapshot;
  const guests = participants.filter(({ role }) => role === "player");
  const joinUrl = `${window.location.origin}/r/${pin}`;

  const save = async (settings: Settings) => {
    setSaving(true);
    setNotice(null);
    const result = await send({
      type: "fishbowl.configure",
      expectedVersion: view.version,
      settings,
    });
    if (result) setNotice(result.status === "accepted" ? "saved" : result.code);
    setSaving(false);
  };

  return (
    <Page>
      <Title>等大家加入</Title>
      {!online && <StatusNotice>連線中斷，正在重新連線…</StatusNotice>}
      <Columns>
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
        <Card>
          <h2>已加入 {guests.length} 人</h2>
          {guests.length === 0 ? (
            <p>還沒有人加入。至少要 4 位參加者才能開始。</p>
          ) : (
            <Guests>
              {guests.map(({ id, nickname }) => (
                <li key={id}>{nickname}</li>
              ))}
            </Guests>
          )}
        </Card>
        <Card>
          <h2>遊戲設定</h2>
          <SettingsForm
            // Start over from the stored values when they change.
            key={JSON.stringify(view.settings)}
            initial={view.settings}
            submitLabel={saving ? "確認中…" : "儲存設定"}
            busy={saving}
            onSubmit={(settings) => void save(settings)}
          />
          {notice === "saved" && <StatusNotice>已儲存。</StatusNotice>}
          {notice && notice !== "saved" && (
            <ErrorNotice>{messageFor(notice)}</ErrorNotice>
          )}
        </Card>
      </Columns>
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
