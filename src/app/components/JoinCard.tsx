import { QRCodeSVG } from "qrcode.react";
import styled from "styled-components";

import { text } from "@/app/text.ts";

import { Card, ErrorNotice } from "./ui.tsx";

const Invitation = styled(Card)`
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 0 0 0.9rem;
  border-radius: 1.8rem;
  text-align: center;
  h2 {
    margin: 0;
    padding: 0.45rem;
    border-bottom: var(--edge);
    background: var(--lilac);
    font-size: 1.75rem;
  }
`;

/** A warning covers the code, so that it does not make the card taller. */
const Code = styled.div`
  position: relative;
  width: min(100%, 20.5rem);
  margin: auto;
  svg {
    display: block;
    width: 100%;
    height: auto;
  }
  [role="alert"] {
    position: absolute;
    inset: 50% 1rem auto;
    margin: 0;
    translate: 0 -50%;
  }
`;

const Address = styled.div`
  padding: 0 0.75rem;
  font-weight: 600;
  strong {
    font-weight: 700;
  }
`;

/** Looks like the field on the home page that takes these digits. */
const Pin = styled.div`
  display: flex;
  justify-content: center;
  gap: 0.35rem;
  margin-top: 0.4rem;
  font-size: min(2.2rem, 11cqw);
  font-weight: 700;
  line-height: 1.35;
  span {
    width: 1.24em;
    border-radius: 0.28em;
    background: #fff0b3;
  }
`;

/** Tells people in the room how to join. */
export function JoinCard({ pin }: { pin: string }) {
  const { host, hostname, origin } = window.location;
  return (
    <Invitation>
      <h2>{text.host.scan}</h2>
      <Code>
        <QRCodeSVG
          value={`${origin}/r/${pin}`}
          size={512}
          marginSize={2}
          fgColor="#401e36"
          bgColor="#fffdf6"
          title={text.host.qrCode(pin)}
        />
        {["localhost", "127.0.0.1"].includes(hostname) && (
          <ErrorNotice>{text.host.localhostWarning}</ErrorNotice>
        )}
      </Code>
      <Address>
        {text.host.orGoTo}{" "}
        <strong style={{ fontSize: `min(1.55rem, ${150 / host.length}cqw)` }}>
          {host}
        </strong>
      </Address>
      <Pin>
        {Array.from(pin, (digit, index) => (
          <span key={index}>{digit}</span>
        ))}
      </Pin>
    </Invitation>
  );
}
