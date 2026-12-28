import { useState } from "react";
import styled from "styled-components";

import type { Settings } from "@/modules/games/fishbowl/commands.ts";
import type { FormEvent, ReactNode } from "react";

import { settingsLimits } from "@/modules/games/fishbowl/limits.ts";

import { Button } from "@/app/components/ui.tsx";
import { text } from "@/app/text.ts";

// Both labels size the same grid cell so the fields stay put during a save.
const SubmitButton = styled(Button)`
  display: inline-grid;
  place-items: center;
  span {
    grid-area: 1 / 1;
  }
  &:disabled > span:first-child,
  &:enabled > span:last-child {
    visibility: hidden;
  }
`;

const Counter = styled.div`
  display: flex;
  align-items: center;
  margin: 1.5rem 0;
  label {
    flex: 1;
    font-size: 1.3rem;
    font-weight: 600;
  }
  small {
    display: block;
    color: #76596e;
    font-size: 0.95rem;
  }
  button {
    padding: 0;
    width: 2.9rem;
    min-height: 2.9rem;
    font-size: 1.75rem;
    background: var(--lilac);
  }
  button:last-child {
    background: var(--mint);
  }
  button:disabled {
    opacity: 0.5;
  }
  input {
    width: 4.75rem;
    padding: 0;
    background: none;
    border: none;
    color: inherit;
    text-align: center;
    font: inherit;
    font-size: 1.85rem;
    font-weight: 700;
    appearance: textfield;
    &::-webkit-inner-spin-button,
    &::-webkit-outer-spin-button {
      appearance: none;
      margin: 0;
    }
  }
  @media (max-width: 59rem) {
    margin: 1rem 0;
    label {
      font-size: 1.06rem;
    }
    input {
      width: 3.5rem;
      font-size: 1.45rem;
    }
    button {
      width: 44px;
      min-height: 44px;
    }
  }
`;

const fields = ["maxPrompts", "turnSeconds"] as const;

const defaults: Settings = {
  maxPrompts: settingsLimits.maxPrompts.default,
  turnSeconds: settingsLimits.turnSeconds.default,
};

type Values = Record<keyof Settings, string>;

const toSettings = (values: Values): Settings => ({
  maxPrompts: Number(values.maxPrompts),
  turnSeconds: Number(values.turnSeconds),
});

type Props = {
  initial?: Settings;
  submitLabel: ReactNode;
  busyLabel: string;
  busy: boolean;
  onSubmit: (settings: Settings) => void;
  /** Reports whether the form differs from the stored settings. */
  onEdited?: (edited: boolean) => void;
  /** Between the fields and the button. */
  children?: ReactNode;
};

export function SettingsForm({
  initial = defaults,
  submitLabel,
  busyLabel,
  busy,
  onSubmit,
  onEdited,
  children,
}: Props) {
  // Text rather than numbers, so that a field can be empty while typing.
  const [values, setValues] = useState<Values>({
    maxPrompts: String(initial.maxPrompts),
    turnSeconds: String(initial.turnSeconds),
  });

  const change = (name: keyof Settings, value: string) => {
    const next = { ...values, [name]: value };
    setValues(next);
    const parsed = toSettings(next);
    onEdited?.(fields.some((field) => parsed[field] !== initial[field]));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit(toSettings(values));
  };

  return (
    <form onSubmit={submit}>
      {fields.map((name) => {
        const { min, max } = settingsLimits[name];
        const input = (
          <input
            id={name}
            type="number"
            inputMode="numeric"
            required
            min={min}
            max={max}
            value={values[name]}
            onChange={(event) => change(name, event.target.value)}
          />
        );
        const label = text.settings.fields[name];
        const step = name === "maxPrompts" ? 1 : 5;
        const unit =
          name === "maxPrompts" ? text.newRoom.nameStep : text.newRoom.timeStep;
        const value = Number(values[name]);
        const adjust = (delta: number) => {
          const next = Math.min(max, Math.max(min, Math.round(value) + delta));
          change(name, String(next));
        };
        return (
          <Counter key={name}>
            <label htmlFor={name}>
              {label}
              <small>
                {min}–{max}
              </small>
            </label>
            <Button
              type="button"
              aria-label={text.newRoom.decrease(unit)}
              disabled={busy || value <= min}
              onClick={() => adjust(-step)}
            >
              −
            </Button>
            {input}
            <Button
              type="button"
              aria-label={text.newRoom.increase(unit)}
              disabled={busy || value >= max}
              onClick={() => adjust(step)}
            >
              +
            </Button>
          </Counter>
        );
      })}
      {children}
      <SubmitButton type="submit" disabled={busy}>
        <span>{submitLabel}</span>
        <span>{busyLabel}</span>
      </SubmitButton>
    </form>
  );
}
