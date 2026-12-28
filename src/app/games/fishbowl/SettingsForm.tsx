import { useState } from "react";
import styled from "styled-components";

import type { Settings } from "@/modules/games/fishbowl/commands.ts";
import type { FormEvent } from "react";

import { settingsLimits } from "@/modules/games/fishbowl/limits.ts";

import { Button, Field } from "@/app/components/ui.tsx";
import { text } from "@/app/text.ts";

// Both labels size the same grid cell so the fields stay put during a save.
const SubmitButton = styled(Button)`
  display: inline-grid;
  place-items: center;
  span {
    grid-area: 1 / 1;
  }
  &:disabled span:first-child,
  &:enabled span:last-child {
    visibility: hidden;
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
  submitLabel: string;
  busyLabel: string;
  busy: boolean;
  onSubmit: (settings: Settings) => void;
  /** Reports whether the form differs from the stored settings. */
  onEdited?: (edited: boolean) => void;
};

export function SettingsForm({
  initial = defaults,
  submitLabel,
  busyLabel,
  busy,
  onSubmit,
  onEdited,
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
        return (
          <Field key={name}>
            {text.settings.fields[name]}
            <input
              type="number"
              inputMode="numeric"
              required
              min={min}
              max={max}
              value={values[name]}
              onChange={(event) => change(name, event.target.value)}
            />
            <small>
              {min}–{max}
            </small>
          </Field>
        );
      })}
      <SubmitButton type="submit" disabled={busy}>
        <span>{submitLabel}</span>
        <span>{busyLabel}</span>
      </SubmitButton>
    </form>
  );
}
