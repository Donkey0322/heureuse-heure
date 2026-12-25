import { type FormEvent, useState } from "react";
import type { Settings } from "../../../modules/games/fishbowl/commands.ts";
import { settingsLimits } from "../../../modules/games/fishbowl/limits.ts";
import { Button, Field } from "../../components/ui.tsx";
import { text } from "../../text.ts";

const fields = ["maxPairs", "turnsPerTeam", "turnSeconds"] as const;

const defaults: Settings = {
  maxPairs: settingsLimits.maxPairs.default,
  turnSeconds: settingsLimits.turnSeconds.default,
  turnsPerTeam: settingsLimits.turnsPerTeam.default,
};

type Values = Record<keyof Settings, string>;

const toSettings = (values: Values): Settings => ({
  maxPairs: Number(values.maxPairs),
  turnSeconds: Number(values.turnSeconds),
  turnsPerTeam: Number(values.turnsPerTeam),
});

type Props = {
  initial?: Settings;
  submitLabel: string;
  busy: boolean;
  onSubmit: (settings: Settings) => void;
  /** Reports whether the form differs from the stored settings. */
  onEdited?: (edited: boolean) => void;
};

export function SettingsForm({
  initial = defaults,
  submitLabel,
  busy,
  onSubmit,
  onEdited,
}: Props) {
  // Text rather than numbers, so that a field can be empty while typing.
  const [values, setValues] = useState<Values>({
    maxPairs: String(initial.maxPairs),
    turnSeconds: String(initial.turnSeconds),
    turnsPerTeam: String(initial.turnsPerTeam),
  });
  const settings = toSettings(values);
  const turns = settings.turnsPerTeam * 2;
  const minutes = Math.ceil((turns * settings.turnSeconds) / 60);

  const change = (name: keyof Settings, value: string) => {
    const next = { ...values, [name]: value };
    setValues(next);
    const parsed = toSettings(next);
    onEdited?.(fields.some((field) => parsed[field] !== initial[field]));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit(settings);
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
              {name === "maxPairs" && `. ${text.settings.maxPairsHint}`}
            </small>
          </Field>
        );
      })}
      <p>{text.settings.estimate(turns, minutes)}</p>
      <Button type="submit" disabled={busy}>
        {submitLabel}
      </Button>
    </form>
  );
}
