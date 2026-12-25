import { type FormEvent, useState } from "react";
import { MAX_PROMPT_CHARACTERS, parts } from "../../../modules/games/fishbowl/limits.ts";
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
import { text } from "../../text.ts";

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
  const valid = parts.every(
    (part) => lengths[part] > 0 && lengths[part] <= MAX_PROMPT_CHARACTERS
  );
  const changed = parts.some(
    (part) => texts[part].trim() !== (stored?.[part] ?? "")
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
    <Card aria-label={text.collecting.prompt(slot + 1)}>
      <h2>{text.collecting.prompt(slot + 1)}</h2>
      <form onSubmit={submit}>
        {parts.map((part) => (
          <Field key={part}>
            {text.partNames[part]}
            <input
              autoComplete="off"
              placeholder={text.collecting.examples[part]}
              value={texts[part]}
              disabled={busy || done}
              onChange={(event) =>
                setTexts({ ...texts, [part]: event.target.value })
              }
            />
            {lengths[part] > MAX_PROMPT_CHARACTERS && (
              <small role="alert">
                {text.collecting.tooLong(MAX_PROMPT_CHARACTERS, lengths[part])}
              </small>
            )}
          </Field>
        ))}
        <Button type="submit" disabled={!valid || !changed || busy || done}>
          {busy
            ? text.collecting.sending
            : stored
              ? text.collecting.update
              : text.collecting.send}
        </Button>
      </form>
      {stored && (
        <StatusNotice>
          {changed ? text.collecting.edited : text.collecting.stored}
        </StatusNotice>
      )}
      <RejectionNotice rejection={rejection} />
    </Card>
  );
}
