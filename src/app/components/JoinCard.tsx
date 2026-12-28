import { QRCodeSVG } from "qrcode.react";
import styled from "styled-components";

import { text } from "@/app/text.ts";

import { Card, ErrorNotice } from "./ui.tsx";

const QrFrame = styled.div`
  max-width: min(16rem, 32vh);
  margin: auto;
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

/** Tells people in the room how to join. */
export function JoinCard({ pin }: { pin: string }) {
  const joinUrl = `${window.location.origin}/r/${pin}`;
  return (
    <Card style={{ textAlign: "center" }}>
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
        <ErrorNotice>{text.host.localhostWarning}</ErrorNotice>
      )}
    </Card>
  );
}
