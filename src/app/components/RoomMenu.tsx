import { useState } from "react";
import styled from "styled-components";

import type { ErrorCode } from "@/types/protocol.ts";

import { closeRoom, errorCodeOf } from "@/app/lib/api.ts";
import { behindCurtain } from "@/app/lib/curtain.ts";
import { navigate } from "@/app/lib/router.ts";
import { clearHost } from "@/app/lib/session.ts";
import { text } from "@/app/text.ts";

import { Button, ErrorNotice, PlainButton } from "./ui.tsx";

/** A free corner on a wide screen, and the end of the page on a phone. */
export const Corner = styled.div`
  margin: 1.5rem auto 0;
  width: fit-content;
  text-align: center;
  button {
    font-size: 0.9rem;
  }
  @media (min-width: 48rem) {
    position: absolute;
    top: 1rem;
    right: 1rem;
    z-index: 6;
    margin: 0;
  }
`;

const Menu = styled.details`
  summary {
    width: fit-content;
    margin: 0 auto;
    padding: 0.3rem 0.85rem;
    border: var(--edge);
    border-radius: 1rem;
    background: #fff;
    font-size: 0.9rem;
  }
  > div {
    width: 17rem;
    margin-top: 0.5rem;
    padding: 1rem;
    border: var(--edge);
    border-radius: 1.25rem;
    background: #fffdf6;
    box-shadow: var(--lift);
  }
  p {
    margin: 0.4rem 0 1rem;
    font-size: 0.85rem;
  }
  p:last-child {
    margin-bottom: 0;
  }
  @media (min-width: 48rem) {
    summary {
      margin-right: 0;
    }
  }
`;

const Danger = styled(Button)`
  width: 100%;
  margin-bottom: 0.6rem;
  background: var(--berry);
`;

const goHome = () => navigate("/");

/** Leaves a player's place in the room as it is. */
export const HomeButton = () => (
  <Corner>
    <PlainButton onClick={goHome}>{text.backHome}</PlainButton>
  </Corner>
);

export function HostMenu({ pin, token }: { pin: string; token: string }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);

  const close = async () => {
    setBusy(true);
    setError(null);
    try {
      // Cover the page first, or it shows a closed room for a moment.
      await behindCurtain(() => undefined);
      await behindCurtain(() => closeRoom({ token }));
      clearHost(pin);
      goHome();
    } catch (caught) {
      setError(errorCodeOf(caught));
      setBusy(false);
    }
  };

  return (
    <Corner>
      <Menu onToggle={() => setAsking(false)}>
        <summary>{text.menu.title}</summary>
        {asking ? (
          <div>
            <p>
              <strong>{text.menu.confirm}</strong>
            </p>
            <Danger disabled={busy} onClick={() => void close()}>
              {busy ? text.menu.closing : text.menu.confirmed}
            </Danger>
            <PlainButton disabled={busy} onClick={() => setAsking(false)}>
              {text.menu.cancel}
            </PlainButton>
            {error && <ErrorNotice>{text.error(error)}</ErrorNotice>}
          </div>
        ) : (
          <div>
            <PlainButton onClick={goHome}>{text.backHome}</PlainButton>
            <p>{text.menu.homeHint}</p>
            <PlainButton onClick={() => setAsking(true)}>
              {text.menu.close}
            </PlainButton>
            <p>{text.menu.closeHint}</p>
          </div>
        )}
      </Menu>
    </Corner>
  );
}
