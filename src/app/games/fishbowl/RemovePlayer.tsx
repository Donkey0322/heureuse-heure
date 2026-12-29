import { useState } from "react";

import type { Snapshot } from "./participants.ts";
import type { ErrorCode } from "@/types/protocol.ts";

import { ErrorNotice } from "@/app/components/ErrorNotice.tsx";
import { Popup } from "@/app/components/Popup.tsx";
import { Answers, Names, Question } from "@/app/components/Question.tsx";
import { Button, Danger } from "@/app/components/ui.tsx";
import { errorCodeOf } from "@/app/lib/api.ts";
import { text } from "@/app/text.ts";

import { nicknameOf } from "./participants.ts";
import { Stand } from "./Stand.tsx";
import { teamTints } from "./teams.ts";

type Props = {
  snapshot: Snapshot;
  /** As the cards show them, so that two equal names can be told apart. */
  teams: readonly string[][];
  remove: (participantId: string) => Promise<unknown>;
};

/** In a dialog, as a tap on a name in the lobby changes its team. */
export function RemovePlayer({ snapshot, teams, remove }: Props) {
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);
  const ids = teams.flat();
  // They may be gone already, for example after a tap on another screen.
  const chosen = picked !== null && ids.includes(picked) ? picked : null;

  const confirm = async (id: string) => {
    setBusy(true);
    setError(null);
    try {
      await remove(id);
      // Back to the names, because there may be more than one to remove.
      setPicked(null);
    } catch (caught) {
      setError(errorCodeOf(caught));
    }
    setBusy(false);
  };

  return (
    <Popup
      label={text.lobby.remove}
      title={
        chosen
          ? text.lobby.removeConfirm(nicknameOf(snapshot, chosen))
          : text.lobby.removeTitle
      }
      width={48}
      onClose={() => {
        setPicked(null);
        setError(null);
      }}
    >
      {chosen ? (
        <Question key={chosen}>
          <p>{text.lobby.removeConfirmHint}</p>
          <Answers>
            <Button disabled={busy} onClick={() => setPicked(null)}>
              {text.lobby.keep}
            </Button>
            <Danger disabled={busy} onClick={() => void confirm(chosen)}>
              {busy ? text.lobby.removing : text.lobby.removeConfirmed}
            </Danger>
          </Answers>
        </Question>
      ) : (
        <Question>
          <p>{text.lobby.removeHint}</p>
          <Names $count={ids.length}>
            {teams.map((team, index) =>
              team.map((id) => (
                <li key={id}>
                  <Stand
                    style={{ background: teamTints[index] }}
                    onClick={() => setPicked(id)}
                  >
                    {nicknameOf(snapshot, id)}
                  </Stand>
                </li>
              ))
            )}
          </Names>
        </Question>
      )}
      {error && <ErrorNotice large {...text.error(error)} />}
    </Popup>
  );
}
