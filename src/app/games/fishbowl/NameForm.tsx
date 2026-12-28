import { useState } from "react";
import styled, { keyframes } from "styled-components";

import type { useAction } from "@/app/lib/useAction.ts";
import type { ReactNode, Ref } from "react";

import { MAX_PROMPT_CHARACTERS } from "@/modules/games/fishbowl/limits.ts";
import { countCharacters, tidySpaces, widthOf } from "@/utils/text.ts";

import { Button } from "@/app/components/ui.tsx";
import { text } from "@/app/text.ts";

import { sideways } from "./PhoneTurn.tsx";

const Form = styled.form`
  width: 100%;
`;

/** The paper to write on, with more of it below. */
const Paper = styled.div`
  position: relative;
  display: grid;
  align-content: center;
  height: clamp(5.75rem, 18.5svh, 9.75rem);
  margin: 1.5rem 0.3rem 1.3rem;
  isolation: isolate;
  &::before,
  &::after,
  > i {
    content: "";
    position: absolute;
    z-index: -2;
    inset: 0;
    border: var(--edge);
    border-radius: 0.9rem;
    background: var(--mint);
    rotate: -3.5deg;
  }
  &::after {
    background: var(--lilac);
    rotate: 2.8deg;
  }
  > i {
    z-index: -1;
    background: #fffdf6;
    rotate: none;
  }
  &:focus-within > i {
    outline: 4px solid #743cb5;
    outline-offset: 2px;
  }
  @media ${sideways} {
    height: 4.6rem;
    margin: 0.9rem 0.3rem 0.8rem;
  }
  input::placeholder {
    color: #806d7a;
    font-weight: 500;
    opacity: 1;
  }
`;

/** The name, over as many lines as it needs. */
const Line = styled.div`
  justify-self: center;
  display: grid;
  width: 82%;
  border-bottom: 3px dashed #c9b5c1;
  font-weight: 700;
  line-height: 1.2;
  text-align: center;
  /* Clear of the sticker, where that reaches further down. */
  @media (max-width: 23rem), ${sideways} {
    width: 74%;
  }
  /* The hidden copy gives the field its height. */
  > * {
    grid-area: 1 / 1;
    margin: 0;
    padding: 0.35rem 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  span {
    visibility: hidden;
  }
  textarea {
    width: 100%;
    height: 100%;
    border: 0;
    border-radius: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    text-align: inherit;
    resize: none;
    overflow: hidden;
  }
  && textarea {
    outline: none;
  }
  textarea::placeholder {
    color: #806d7a;
    font-weight: 500;
    opacity: 1;
  }
`;

const LARGEST = 1.9;
/** Below this, two lines are easier to read than one. */
const ONE_LINE = 1.4;

/** In rem. Below 1, a phone would zoom in on the field. */
function sizeOf(name: string) {
  const width = widthOf(name) || 1;
  const one = Math.min(LARGEST, 14.5 / width);
  return one >= ONE_LINE ? one : Math.max(1, Math.min(ONE_LINE, 26 / width));
}

const shake = keyframes`
  20%, 60% { transform: translateX(-5px); }
  40%, 80% { transform: translateX(5px); }
`;

const Problem = styled.div`
  margin: -0.3rem 0 0.9rem;
  padding: 0.4rem 0.7rem;
  border: 3px solid;
  border-radius: 0.9rem;
  background: #fffdf6;
  color: #a40d40;
  font-size: 1.05rem;
  font-weight: 700;
  line-height: 1.25;
  text-wrap: balance;
  animation: ${shake} 0.35s ease-out;
  @media ${sideways} {
    margin: -0.2rem 0 0.6rem;
    font-size: 0.95rem;
    text-wrap: wrap;
  }
`;

const Submit = styled(Button)`
  width: 100%;
  min-height: 3.75rem;
  border-radius: 1.2rem;
  font-size: 1.45rem;
  @media ${sideways} {
    min-height: 3rem;
    font-size: 1.25rem;
  }
`;

type Props = {
  slot: number;
  value: string;
  onChange: (value: string) => void;
  onSubmit: (name: string) => void;
  action: Pick<ReturnType<typeof useAction>, "rejection">;
  /** Between sending a name and seeing it arrive. */
  waiting: boolean;
  /** What the button does. */
  label: string;
  /** What is there already, which needs no sending. */
  stored?: string;
  /** Hangs over a corner of the paper. */
  sticker?: ReactNode;
  formRef?: Ref<HTMLFormElement>;
};

export function NameForm({
  slot,
  value,
  onChange,
  onSubmit,
  action: { rejection },
  waiting,
  label,
  stored = "",
  sticker,
  formRef,
}: Props) {
  const [sent, setSent] = useState("");
  const name = tidySpaces(value);
  const length = countCharacters(name);
  const tooLong = length > MAX_PROMPT_CHARACTERS;
  const ready = length > 0 && !tooLong && !waiting && name !== stored;
  const problem = tooLong
    ? text.collecting.tooLong(MAX_PROMPT_CHARACTERS, length)
    : // It says nothing about the name that someone tries next.
      name === sent &&
      rejection &&
      text.error(rejection.code, rejection.details);
  const submit = () => {
    if (!ready) return;
    setSent(name);
    onSubmit(name);
  };
  return (
    <Form
      ref={formRef}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <Paper>
        <i />
        <Line style={{ fontSize: `${sizeOf(value)}rem` }}>
          <span aria-hidden="true">{value || text.collecting.example}</span>
          {/* Not disabled while it waits, or a phone would put its keyboard away. */}
          <textarea
            rows={1}
            aria-label={text.collecting.prompt(slot + 1)}
            autoComplete="off"
            enterKeyHint="send"
            placeholder={text.collecting.example}
            value={value}
            readOnly={waiting}
            onChange={({ target, nativeEvent }) => {
              // Unlike the key itself, this never comes from choosing a word
              // while typing Chinese.
              if ((nativeEvent as InputEvent).inputType === "insertLineBreak")
                submit();
              else onChange(target.value.replace(/\n/g, " "));
            }}
          />
        </Line>
        {sticker}
      </Paper>
      {problem && <Problem role="alert">{problem}</Problem>}
      <Submit type="submit" disabled={!ready}>
        {waiting ? text.collecting.sending : label}
      </Submit>
    </Form>
  );
}
