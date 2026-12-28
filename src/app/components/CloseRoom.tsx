import { useRef, useState } from "react";
import styled from "styled-components";

import type { ErrorCode } from "@/types/protocol.ts";

import { closeRoom, errorCodeOf } from "@/app/lib/api.ts";
import { behindCurtain } from "@/app/lib/curtain.ts";
import { navigate } from "@/app/lib/router.ts";
import { clearHost } from "@/app/lib/session.ts";
import { text } from "@/app/text.ts";

import { ErrorNotice } from "./ErrorNotice.tsx";
import { Popup } from "./Popup.tsx";
import { Answers, Question } from "./Question.tsx";
import { Button } from "./ui.tsx";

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

const Danger = styled(Button)`
  background: #d3265f;
  color: #fff;
`;

export function CloseRoom({ pin, token }: { pin: string; token: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);

  const close = async () => {
    // It would stay above the curtain.
    dialog.current?.close();
    setBusy(true);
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
    <Popup
      handle={dialog}
      opener={Trigger}
      onClose={() => setError(null)}
      disabled={busy}
      label={busy ? text.menu.closing : text.menu.close}
      title={text.menu.confirm}
    >
      <Question>
        <p>{text.menu.confirmHint}</p>
        <Answers>
          <Button onClick={() => dialog.current?.close()}>
            {text.menu.cancel}
          </Button>
          <Danger onClick={() => void close()}>{text.menu.confirmed}</Danger>
        </Answers>
      </Question>
      {error && <ErrorNotice large {...text.error(error)} />}
    </Popup>
  );
}
