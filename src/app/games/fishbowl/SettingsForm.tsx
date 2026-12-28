import { useState } from "react";
import styled, { css } from "styled-components";

import type { Settings } from "@/modules/games/fishbowl/commands.ts";
import type { FormEvent, ReactNode } from "react";

import { settingsLimits } from "@/modules/games/fishbowl/limits.ts";

import { Button } from "@/app/components/ui.tsx";
import { text } from "@/app/text.ts";

import { Icon } from "./RuleParts.tsx";
import { RulePicture } from "./RulePicture.tsx";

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

const Submit = styled.div`
  position: relative;
  display: grid;
`;

const Counter = styled.div<{ $large: boolean }>`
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
  ${({ $large }) =>
    $large &&
    css`
      && {
        margin: 0;
        padding: 1rem 0;
      }
      & + & {
        border-top: 3px dashed #e2d4cc;
      }
      ${Icon} {
        margin-right: 1rem;
      }
      @media (max-height: 26rem) {
        && {
          padding: 0.35rem 0;
        }
      }
      @media (max-width: 36rem) {
        ${Icon} {
          display: none;
        }
      }
      @media (min-width: 60rem) and (min-height: 35rem) {
        ${Icon} {
          width: 4.8rem;
          border-radius: 1.3rem;
        }
        label {
          font-size: 1.8rem;
          line-height: 1.2;
        }
        small {
          font-size: 1.3rem;
        }
        button {
          width: 4rem;
          min-height: 4rem;
          border-radius: 1.2rem;
          font-size: 2.4rem;
        }
        input {
          width: 7rem;
          font-size: 3rem;
        }
      }
    `}
`;

/** What the numbers add up to. */
const Note = styled.p`
  && {
    margin: 0.3rem 0 1.3rem;
    @media (max-height: 26rem) {
      margin-bottom: 0.7rem;
    }
  }
  padding: 0.5rem 0.9rem;
  border: var(--edge);
  border-radius: 1.1rem;
  background: #dff1ff;
  font-size: 1.05rem;
  font-weight: 600;
  text-align: center;
  @media (min-width: 60rem) and (min-height: 35rem) {
    font-size: 1.5rem;
  }
`;

const fields = ["maxPrompts", "turnSeconds"] as const;

const defaults: Settings = {
  maxPrompts: settingsLimits.maxPrompts.default,
  turnSeconds: settingsLimits.turnSeconds.default,
};

const pictures = {
  maxPrompts: { color: "var(--lemon)", drawing: <RulePicture name="write" /> },
  turnSeconds: { color: "#a9dcff", drawing: <RulePicture name="clock" /> },
};

/** While someone types, a field may be empty or out of range. */
const within = (name: keyof Settings, value: number) => {
  const { min, max } = settingsLimits[name];
  return Math.min(max, Math.max(min, Math.round(value)));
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
  /** Lies over the button once the settings are stored. */
  confirmation?: ReactNode;
  /** With pictures, and readable from afar on a TV. */
  large?: boolean;
  /** Says what the settings lead to. */
  describe?: (settings: Settings) => string | null;
};

export function SettingsForm({
  initial = defaults,
  submitLabel,
  busyLabel,
  busy,
  onSubmit,
  onEdited,
  children,
  confirmation,
  large = false,
  describe,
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

  const current = toSettings(values);
  const note = describe?.({
    maxPrompts: within("maxPrompts", current.maxPrompts),
    turnSeconds: within("turnSeconds", current.turnSeconds),
  });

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
          change(name, String(within(name, value + delta)));
        };
        return (
          <Counter key={name} $large={large}>
            {large && (
              <Icon style={{ background: pictures[name].color }}>
                {pictures[name].drawing}
              </Icon>
            )}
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
      {note && <Note aria-live="polite">{note}</Note>}
      {children}
      <Submit>
        <SubmitButton type="submit" disabled={busy}>
          <span>{submitLabel}</span>
          <span>{busyLabel}</span>
        </SubmitButton>
        {confirmation}
      </Submit>
    </form>
  );
}
