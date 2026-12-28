import { useState } from "react";
import styled from "styled-components";

import type { View } from "../../../modules/games/fishbowl/view.ts";
import type { Send } from "../../lib/useAction.ts";
import type { FormEvent } from "react";

import { MAX_PROMPT_CHARACTERS } from "../../../modules/games/fishbowl/limits.ts";
import { countCharacters, tidySpaces } from "../../../utils/text.ts";

import { Button, Field, RejectionNotice } from "../../components/ui.tsx";
import { useAction } from "../../lib/useAction.ts";
import { text } from "../../text.ts";

/** A new name gets the most room. What was sent stays compact below it. */
const Row = styled.form<{ $isNew: boolean }>`
  display: flex;
  flex-direction: ${({ $isNew }) => ($isNew ? "column" : "row")};
  align-items: ${({ $isNew }) => ($isNew ? "stretch" : "start")};
  gap: 0.75rem;

  label {
    flex: 1;
    margin: 0;
  }
  small {
    margin-top: 0.3rem;
  }
  ${({ $isNew }) =>
    $isNew
      ? "input, button { min-height: 3.6rem; font-size: 1.3rem; }"
      : "button { margin-top: 1.85rem; }"}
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
  const name = tidySpaces(value);
  const length = countCharacters(name);
  const changed = name !== (stored?.text ?? "");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run({
      type: "fishbowl.submit",
      slot,
      expectedRevision: stored?.revision ?? 0,
      text: name,
    });
  };

  return (
    <>
      <Row $isNew={!stored} onSubmit={submit}>
        <Field>
          {text.collecting.prompt(slot + 1)}
          <input
            autoComplete="off"
            enterKeyHint="send"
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
