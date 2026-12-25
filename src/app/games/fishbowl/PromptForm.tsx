import { type FormEvent, useState } from "react";
import type { Part } from "../../../modules/games/fishbowl/commands.ts";
import { MAX_PROMPT_CHARACTERS } from "../../../modules/games/fishbowl/limits.ts";
import type { View } from "../../../modules/games/fishbowl/view.ts";
import { countCharacters } from "../../../utils/text.ts";
import {
  Button,
  Card,
  Field,
  RejectionNotice,
  StatusNotice,
} from "../../components/ui.tsx";
import { type Send, useAction } from "../../lib/useAction.ts";

const fields: { part: Part; label: string; example: string }[] = [
  { part: "place", label: "地點", example: "例如：電影院" },
  { part: "action", label: "動作", example: "例如：刷牙" },
];

type Props = {
  slot: number;
  /** What the server holds for this slot, if anything. */
  stored: View["ownSubmissions"][number] | undefined;
  send: Send;
};

/** Mount again when the stored revision changes, to show what was stored. */
export function PromptForm({ slot, stored, send }: Props) {
  const [texts, setTexts] = useState({
    place: stored?.place ?? "",
    action: stored?.action ?? "",
  });
  const { busy, done, rejection, run } = useAction(send);
  const lengths = {
    place: countCharacters(texts.place.trim()),
    action: countCharacters(texts.action.trim()),
  };
  const valid = fields.every(
    ({ part }) => lengths[part] > 0 && lengths[part] <= MAX_PROMPT_CHARACTERS
  );
  const changed = fields.some(
    ({ part }) => texts[part].trim() !== (stored?.[part] ?? "")
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run({
      type: "fishbowl.submit",
      slot,
      expectedRevision: stored?.revision ?? 0,
      place: texts.place,
      action: texts.action,
    });
  };

  return (
    <Card aria-label={`第 ${slot + 1} 題`}>
      <h2>第 {slot + 1} 題</h2>
      <form onSubmit={submit}>
        {fields.map(({ part, label, example }) => (
          <Field key={part}>
            {label}
            <input
              autoComplete="off"
              placeholder={example}
              value={texts[part]}
              disabled={busy || done}
              onChange={(event) =>
                setTexts({ ...texts, [part]: event.target.value })
              }
            />
            {lengths[part] > MAX_PROMPT_CHARACTERS && (
              <small role="alert">
                太長了，最多 {MAX_PROMPT_CHARACTERS} 個字，現在有{" "}
                {lengths[part]} 個字。
              </small>
            )}
          </Field>
        ))}
        <Button type="submit" disabled={!valid || !changed || busy || done}>
          {busy ? "送出中…" : stored ? "更新" : "送出"}
        </Button>
      </form>
      {stored && (
        <StatusNotice>
          {changed ? "修改還沒送出。" : "已送出。鎖定前都可以改。"}
        </StatusNotice>
      )}
      <RejectionNotice rejection={rejection} />
    </Card>
  );
}
