import { type FormEvent, useState } from "react";
import type { Settings } from "../../../modules/games/fishbowl/commands.ts";
import { settingsLimits } from "../../../modules/games/fishbowl/limits.ts";
import { Button, Field } from "../../components/ui.tsx";

const fields = [
  {
    name: "maxPairs",
    label: "每人最多出幾題",
    hint: "一題是一個地點加一個動作，可以少交",
  },
  { name: "turnsPerTeam", label: "每隊玩幾回合", hint: "" },
  { name: "turnSeconds", label: "每回合幾秒", hint: "" },
] as const;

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
    onEdited?.(fields.some((field) => parsed[field.name] !== initial[field.name]));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit(settings);
  };

  return (
    <form onSubmit={submit}>
      {fields.map(({ name, label, hint }) => {
        const { min, max } = settingsLimits[name];
        return (
          <Field key={name}>
            {label}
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
              {hint && `，${hint}`}
            </small>
          </Field>
        );
      })}
      <p>
        兩隊共 {turns} 回合，光計時就要約 {minutes} 分鐘。
      </p>
      <Button type="submit" disabled={busy}>
        {submitLabel}
      </Button>
    </form>
  );
}
