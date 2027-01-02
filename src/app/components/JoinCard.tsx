import { QRCodeSVG } from "qrcode.react";
import styled from "styled-components";

import { addressOf } from "@/app/lib/language.ts";
import { text } from "@/app/text.ts";

import { Card } from "./ui.tsx";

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

const Code = styled.div`
  width: min(100%, 20.5rem);
  margin: auto;
  svg {
    display: block;
    width: 100%;
    height: auto;
  }
`;

/** Instead of a code that would lead every phone to itself. */
const NoCode = styled(Code)`
  display: grid;
  align-content: center;
  justify-items: center;
  box-sizing: border-box;
  aspect-ratio: 1;
  padding: 0 1rem;
  font-size: 1.15rem;
  font-weight: 600;
  line-height: 1.25;
  text-wrap: balance;
  img {
    width: 10rem;
    max-width: 60%;
  }
  strong {
    margin: 0.6rem 0 0.4rem;
    font-size: 1.6rem;
    font-weight: 700;
    line-height: 1.1;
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
  const home = host + addressOf("/").replace(/\/$/, "");
  const unreachable = ["localhost", "127.0.0.1"].includes(hostname);
  return (
    <Invitation>
      <h2>{text.host.scan}</h2>
      {unreachable ? (
        <NoCode role="alert">
          <img src="/puzzled.webp" alt="" />
          <strong>{text.host.localhost}</strong>
          {text.host.localhostHint}
        </NoCode>
      ) : (
        <>
          <Code>
            <QRCodeSVG
              value={origin + addressOf(`/r/${pin}`)}
              size={512}
              marginSize={2}
              fgColor="#401e36"
              bgColor="#fffdf6"
              title={text.host.qrCode(pin)}
            />
          </Code>
          <Address>
            {text.host.orGoTo}{" "}
            <strong
              style={{ fontSize: `min(1.55rem, ${150 / home.length}cqw)` }}
            >
              {home}
            </strong>
          </Address>
        </>
      )}
      <Pin>
        {Array.from(pin, (digit, index) => (
          <span key={index}>{digit}</span>
        ))}
      </Pin>
    </Invitation>
  );
}
