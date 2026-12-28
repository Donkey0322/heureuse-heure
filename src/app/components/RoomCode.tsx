import { useState } from "react";
import styled from "styled-components";

import { text } from "@/app/text.ts";

const Cells = styled.div`
  min-width: 0;
  position: relative;
  display: flex;
  gap: 0.23rem;
  width: 12.91rem;
  container-type: inline-size;
  cursor: text;

  i {
    flex: 1 1 0;
    height: 2.65rem;
    border-radius: 0.62rem;
    background: #f7efdf;
    display: grid;
    place-items: center;
    font-size: 1.55rem;
    font-style: normal;
    border: 2px solid transparent;
  }
  i:empty:before {
    content: "";
    background: #baa7a3;
    width: 0.5rem;
    height: 3px;
    border-radius: 4px;
  }
  i:not(:empty) {
    animation: digit 0.22s ease-out;
  }
  @keyframes digit {
    from {
      transform: translateY(4px) scale(0.82);
    }
    60% {
      transform: translateY(-3px) scale(1.08);
    }
  }
  &:focus-within {
    outline: 2px solid #8850cd;
    outline-offset: 3px;
    border-radius: 0.62rem;
  }
  &:focus-within i.next {
    border-color: var(--ink);
    background: #fff5a4;
  }
  &:has([aria-invalid="true"]) i {
    background: #ffe2ea;
  }
  &:focus-within i.selected {
    background: var(--lilac);
  }

  input {
    position: absolute;
    inset: 0;
    width: 100%;
    /* Match the native text hit areas to the six visible cells. */
    font-family: monospace;
    letter-spacing: calc(100cqw / 6 - 1ch);
    padding: 0;
    border: 0;
    opacity: 0;
    cursor: text;
  }
`;

type RoomCodeProps = {
  pin: string;
  busy: boolean;
  invalid: boolean;
  onChange: (value: string) => void;
};

// Keep one native input for paste, selection and the numeric keyboard.
export function RoomCode({ pin, busy, invalid, onChange }: RoomCodeProps) {
  const [[start, end], setSelection] = useState<[number, number]>([0, 0]);
  return (
    <>
      <label htmlFor="pin">{text.home.roomCode}</label>
      <Cells className="code">
        {Array.from({ length: 6 }, (_, i) => (
          <i
            aria-hidden="true"
            key={i}
            className={
              i >= start && i < end
                ? "selected"
                : i === Math.min(start, 5)
                  ? "next"
                  : undefined
            }
          >
            {pin[i]}
          </i>
        ))}
        <input
          id="pin"
          required
          inputMode="numeric"
          autoComplete="off"
          pattern="[0-9]{6}"
          maxLength={6}
          title={text.home.roomCodeHint}
          placeholder={text.home.roomCodeHint}
          readOnly={busy}
          aria-invalid={invalid}
          value={pin}
          onSelect={({ currentTarget }) =>
            setSelection([
              currentTarget.selectionStart ?? 0,
              currentTarget.selectionEnd ?? 0,
            ])
          }
          onChange={(event) => onChange(event.target.value.replace(/\D/g, ""))}
        />
      </Cells>
    </>
  );
}
