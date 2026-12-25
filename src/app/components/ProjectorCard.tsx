import { useState } from "react";
import type { ErrorCode } from "../../types/protocol.ts";
import { addDisplay, errorCodeOf } from "../lib/api.ts";
import { newToken, readHost, saveHost } from "../lib/session.ts";
import { text } from "../text.ts";
import { Button, Card, ErrorNotice } from "./ui.tsx";

/** Lets the host open a view that is safe to show to everyone. */
export function ProjectorCard({ token }: { token: string }) {
  const [display, setDisplay] = useState(() => readHost()?.display);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);

  const create = async () => {
    setBusy(true);
    setError(null);
    // Reuse the token of an attempt whose answer was lost.
    const displayToken = display?.token ?? newToken();
    const save = (created: boolean) => {
      const next = { token: displayToken, created };
      saveHost({ token, created: true, display: next });
      setDisplay(next);
    };
    save(false);
    try {
      await addDisplay({ token, displayToken });
      save(true);
    } catch (caught) {
      setError(errorCodeOf(caught));
    }
    setBusy(false);
  };

  // After the #, so that browsers never send the token to a server.
  const url = `${window.location.origin}/display#${display?.token}`;
  return (
    <Card style={{ marginTop: "1rem" }}>
      <h2>{text.projector.title}</h2>
      <p>{text.projector.explain}</p>
      {display?.created ? (
        <>
          <a href={url} target="_blank" rel="noopener">
            {text.projector.open}
          </a>
          <p>
            <small>{text.projector.elsewhere}</small>
          </p>
          <code style={{ overflowWrap: "anywhere" }}>{url}</code>
        </>
      ) : (
        <Button disabled={busy} onClick={() => void create()}>
          {text.projector.create}
        </Button>
      )}
      {error && <ErrorNotice>{text.error(error)}</ErrorNotice>}
    </Card>
  );
}
