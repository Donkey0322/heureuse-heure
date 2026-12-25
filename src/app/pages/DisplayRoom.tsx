import { useState } from "react";
import { createGlobalStyle } from "styled-components";
import type { View } from "../../modules/games/fishbowl/view.ts";
import { ErrorNotice, Page, StatusNotice } from "../components/ui.tsx";
import { DisplayView } from "../games/fishbowl/DisplayView.tsx";
import { readDisplay, saveDisplay } from "../lib/session.ts";
import { useRoom } from "../lib/useRoom.ts";
import { text } from "../text.ts";

/** Everything is sized in rem, so this alone makes it readable from afar. */
const LargeText = createGlobalStyle`
  html { font-size: clamp(16px, 1.55vw, 48px); }
`;

/** Takes the token out of the address, where the audience could read it. */
function takeToken(): string | null {
  const token = window.location.hash.slice(1);
  if (!token) return readDisplay();
  saveDisplay(token);
  window.history.replaceState(null, "", window.location.pathname);
  return token;
}

function Room({ token }: { token: string }) {
  const { snapshot, online, closed, serverNow } = useRoom<View>(token);
  if (closed) return <ErrorNotice>{text.error(closed)}</ErrorNotice>;
  if (!snapshot) return <StatusNotice>{text.connecting}</StatusNotice>;
  return (
    <>
      {!online && <StatusNotice>{text.reconnecting}</StatusNotice>}
      <DisplayView snapshot={snapshot} serverNow={serverNow} />
    </>
  );
}

export function DisplayRoom() {
  const [token] = useState(takeToken);
  return (
    <Page>
      <LargeText />
      {token ? (
        <Room token={token} />
      ) : (
        <ErrorNotice>{text.projector.noLink}</ErrorNotice>
      )}
    </Page>
  );
}
