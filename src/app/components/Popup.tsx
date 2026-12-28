import { Fragment, useRef, useState } from "react";
import styled, { keyframes } from "styled-components";

import type { ReactNode } from "react";

import { text } from "@/app/text.ts";

import { Button } from "./ui.tsx";

const Main = styled(Button)`
  padding: 0.55rem 2.2rem;
  font-size: 1.75rem;
  line-height: 1.2;
`;

const Trigger = styled(Button)`
  min-height: max(44px, 2.4rem);
  padding: 0.35rem 1rem;
  background: #fffdf6;
  box-shadow: none;
  font-size: 1.05rem;
  @media (hover: hover) {
    &:enabled:hover {
      background: var(--lemon);
    }
  }
`;

const pop = keyframes`
  from { opacity: 0; transform: translateY(1.25rem) scale(.86); }
  65% { transform: scale(1.03); }
`;

const Dialog = styled.dialog<{ $wide: boolean; $high: boolean }>`
  width: min(${({ $wide }) => ($wide ? 60 : 38)}rem, 92vw);
  max-height: 86svh;
  padding: 0;
  color: var(--ink);
  background: #fffdf6;
  border: var(--edge);
  border-radius: 1.8rem;
  box-shadow: 0 0.4rem var(--ink);
  text-align: center;
  /* A phone's keyboard covers the lower half. */
  @media (max-width: 48rem) {
    ${({ $high }) => $high && "margin-top: 4rem;"}
  }
  &[open] {
    animation: ${pop} 0.32s ease-out;
  }
  &::backdrop {
    background: #32172e88;
  }
  h2 {
    margin: 0 2.4rem;
    font-size: ${({ $wide }) => ($wide ? "min(2.3rem, 8vw)" : "1.7rem")};
    line-height: 1.2;
    text-wrap: balance;
  }
  p {
    margin: 0.7rem 0 0;
    text-wrap: balance;
  }
`;

/** Fills the dialog, so that only a click beside it hits the dialog itself. */
const Inside = styled.div`
  position: relative;
  padding: 1.6rem 1.5rem 1.7rem;
`;

const Close = styled(Button)`
  position: absolute;
  top: 1.1rem;
  right: 1.1rem;
  display: grid;
  place-items: center;
  width: max(44px, 2.4rem);
  min-height: 0;
  aspect-ratio: 1;
  padding: 0;
  border-radius: 50%;
  background: #fff;
  svg {
    width: 1.1rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 3.2;
    stroke-linecap: round;
  }
`;

type Props = {
  /** On the button that opens it. */
  label: ReactNode;
  title: string;
  /** Opening it is the next step for most, not an extra. */
  main?: boolean;
  /** For a lot of content. */
  wide?: boolean;
  /** For something to type in. */
  high?: boolean;
  /** Forgets on closing what someone did in it. */
  fresh?: boolean;
  /** Replaces the button that opens it. */
  opener?: typeof Trigger;
  disabled?: boolean;
  children: ReactNode;
};

/** A button that opens a dialog. A form with method="dialog" closes it. */
export function Popup({
  label,
  title,
  main = false,
  wide = false,
  high = false,
  fresh = false,
  opener,
  disabled = false,
  children,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [closed, setClosed] = useState(0);
  const Opener = opener ?? (main ? Main : Trigger);
  return (
    <>
      <Opener
        disabled={disabled}
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        {label}
      </Opener>
      <Dialog
        ref={dialog}
        $wide={wide}
        $high={high}
        onClose={() => setClosed(closed + 1)}
        aria-label={title}
        onClick={({ target, currentTarget }) => {
          if (target === currentTarget) currentTarget.close();
        }}
      >
        <Inside>
          <h2>{title}</h2>
          <Fragment key={fresh ? closed : 0}>{children}</Fragment>
          <form method="dialog">
            <Close type="submit" aria-label={text.home.close}>
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="M5 5l14 14M19 5L5 19" />
              </svg>
            </Close>
          </form>
        </Inside>
      </Dialog>
    </>
  );
}
