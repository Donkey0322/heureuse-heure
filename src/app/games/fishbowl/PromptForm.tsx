import { type FormEvent, useState } from "react";
import styled from "styled-components";
import { MAX_PROMPT_CHARACTERS } from "../../../modules/games/fishbowl/limits.ts";
import type { View } from "../../../modules/games/fishbowl/view.ts";
import { countCharacters } from "../../../utils/text.ts";
import { Button, Field, RejectionNotice } from "../../components/ui.tsx";
import { type Send, useAction } from "../../lib/useAction.ts";
import { text } from "../../text.ts";

const Row = styled.form`
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 0 0.75rem;
  align-items: start;
  max-width: 32rem;

  button {
    margin-top: 1.85rem;
  }
`;

type Props = {
  slot: number;
  /** What the server holds for this slot, if anything. */
  stored: View["ownSubmissions"][number] | undefined;
  send: Send;
};

/** Mount again when the stored revision changes, to show what was stored. */
export function PromptForm({ slot, stored, send }: Props) {
  const [value, setValue] = useState(stored?.text ?? "");
  const { busy, done, rejection, run } = useAction(send);
  const length = countCharacters(value.trim());
  const changed = value.trim() !== (stored?.text ?? "");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run({
      type: "fishbowl.submit",
      slot,
      expectedRevision: stored?.revision ?? 0,
      text: value,
    });
  };

  return (
    <>
      <Row onSubmit={submit}>
        <Field>
          {text.collecting.prompt(slot + 1)}
          <input
            autoComplete="off"
            placeholder={text.collecting.example}
            value={value}
            disabled={busy || done}
            onChange={(event) => setValue(event.target.value)}
          />
          {stored && (
            <small>
              {changed ? text.collecting.edited : `✓ ${text.collecting.stored}`}
            </small>
          )}
          {length > MAX_PROMPT_CHARACTERS && (
            <small role="alert">
              {" "}
              {text.collecting.tooLong(MAX_PROMPT_CHARACTERS, length)}
            </small>
          )}
        </Field>
        {/* An unchanged name needs no button, which leaves the list quieter. */}
        {(changed || !stored) && (
          <Button
            type="submit"
            disabled={
              length === 0 || length > MAX_PROMPT_CHARACTERS || busy || done
            }
          >
            {busy
              ? text.collecting.sending
              : stored
                ? text.collecting.update
                : text.collecting.send}
          </Button>
        )}
      </Row>
      <RejectionNotice rejection={rejection} />
    </>
  );
}
