import { useRef, useState } from "react";
import styled from "styled-components";

import type { ErrorCode } from "@/types/protocol.ts";

import { closeRoom, errorCodeOf } from "@/app/lib/api.ts";
import { behindCurtain } from "@/app/lib/curtain.ts";
import { navigate } from "@/app/lib/router.ts";
import { clearHost } from "@/app/lib/session.ts";
import { text } from "@/app/text.ts";

import { Button, ErrorNotice, PlainButton } from "./ui.tsx";

const Trigger = styled(Button)`
  background: #fffdf6;
  font-size: 0.9rem;
  padding: 0.35rem 0.85rem;
  min-height: max(44px, 2.25rem);
  box-shadow: none;
  &:hover {
    background: #ffe2eb;
  }
`;

const Confirm = styled.dialog`
  width: min(19rem, 90vw);
  color: var(--ink);
  padding: 1.25rem;
  background: #fffdf6;
  border: var(--edge);
  border-radius: 1.25rem;
  box-shadow: var(--lift);
  &::backdrop {
    background: #401e3666;
  }
  button {
    width: 100%;
    margin-top: 0.8rem;
  }
`;

const Danger = styled(Button)`
  background: var(--berry);
`;

export function CloseRoom({ pin, token }: { pin: string; token: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);

  const close = async () => {
    dialog.current?.close();
    setBusy(true);
    setError(null);
    try {
      // Cover the page first, or it shows a closed room for a moment.
      await behindCurtain(() => undefined);
      await behindCurtain(() => closeRoom({ token }));
      clearHost(pin);
      navigate("/");
    } catch (caught) {
      setError(errorCodeOf(caught));
      setBusy(false);
      dialog.current?.showModal();
    }
  };

  return (
    <>
      <Trigger
        disabled={busy}
        aria-haspopup="dialog"
        onClick={() => {
          setError(null);
          dialog.current?.showModal();
        }}
      >
        {busy ? text.menu.closing : text.menu.close}
      </Trigger>
      <Confirm ref={dialog} aria-labelledby="close-title">
        <strong id="close-title">{text.menu.confirm}</strong>
        <PlainButton onClick={() => dialog.current?.close()}>
          {text.menu.cancel}
        </PlainButton>
        <Danger onClick={() => void close()}>{text.menu.confirmed}</Danger>
        {error && <ErrorNotice>{text.error(error)}</ErrorNotice>}
      </Confirm>
    </>
  );
}
