import { Fragment, useRef, useState } from "react";
import styled, { keyframes } from "styled-components";

import type { ReactNode, RefObject } from "react";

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

/** Only holds the place, so that something can stand out over the edge. */
const Dialog = styled.dialog<{ $width: number; $high: boolean }>`
  width: min(${({ $width }) => $width}rem, 92vw);
  max-height: none;
  padding: 0;
  overflow: visible;
  border: 0;
  background: none;
  color: var(--ink);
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
`;

/** Fills the dialog, so that only a click beside it hits the dialog itself. */
const Frame = styled.div`
  --band: 3.5rem;
  position: relative;
  display: flex;
  flex-direction: column;
  max-height: 86svh;
  overflow: hidden;
  border: var(--edge);
  border-radius: 1.8rem;
  background: #fffdf6;
  box-shadow: 0 0.4rem var(--ink);
  h2 {
    flex: none;
    display: grid;
    align-content: center;
    min-height: var(--band);
    /* Rounding can leave a gap beside the border. */
    margin: 0 -1px;
    padding: 0.4rem 3.9rem;
    border-bottom: var(--edge);
    font-size: 1.45rem;
    line-height: 1.15;
    text-wrap: balance;
  }
  @media (max-height: 36rem) {
    max-height: 94svh;
  }
  @media (min-width: 60rem) and (min-height: 35rem) {
    --band: 4.3rem;
    h2 {
      font-size: 2.4rem;
    }
  }
`;

const Inside = styled.div`
  min-height: 0;
  padding: 1.3rem 1.5rem 1.7rem;
  overflow: auto;
  p {
    margin: 0.7rem 0 0;
    text-wrap: balance;
  }
  > :first-child {
    margin-top: 0;
  }
  /* A phone held sideways. */
  @media (max-height: 26rem) {
    padding-block: 0.8rem 1rem;
  }
`;

const Close = styled(Button)`
  position: absolute;
  top: calc(var(--band) / 2);
  right: 0.8rem;
  translate: 0 -55%;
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
  /** On the button that opens it. Without one, use `handle` to open it. */
  label?: ReactNode;
  title: string;
  /** Opening it is the next step for most, not an extra. */
  main?: boolean;
  /** In rem, where the screen is large enough. */
  width?: number;
  /** Behind the title. */
  color?: string;
  /** Before the title. */
  icon?: string;
  /** Stands out over a corner. */
  sticker?: ReactNode;
  /** For something to type in. */
  high?: boolean;
  /** Forgets on closing what someone did in it. */
  fresh?: boolean;
  /** Replaces the button that opens it. */
  opener?: typeof Trigger;
  /** For opening it from outside. */
  handle?: RefObject<HTMLDialogElement>;
  onClose?: () => void;
  disabled?: boolean;
  children: ReactNode;
};

/** A button that opens a dialog. A form with method="dialog" closes it. */
export function Popup({
  label,
  title,
  main = false,
  width = 38,
  color = "var(--lilac)",
  icon,
  sticker,
  high = false,
  fresh = false,
  opener,
  handle,
  onClose,
  disabled = false,
  children,
}: Props) {
  const own = useRef<HTMLDialogElement>(null);
  const dialog = handle ?? own;
  const [closed, setClosed] = useState(0);
  const Opener = opener ?? (main ? Main : Trigger);
  return (
    <>
      {label && (
        <Opener
          disabled={disabled}
          aria-haspopup="dialog"
          onClick={() => dialog.current?.showModal()}
        >
          {label}
        </Opener>
      )}
      <Dialog
        ref={dialog}
        $width={width}
        $high={high}
        onClose={() => {
          setClosed(closed + 1);
          onClose?.();
        }}
        aria-label={title}
        onClick={({ target, currentTarget }) => {
          if (target === currentTarget) currentTarget.close();
        }}
      >
        <Frame>
          <h2 style={{ background: color }}>
            <span>
              {icon && <span aria-hidden="true">{icon} </span>}
              {title}
            </span>
          </h2>
          <Inside>
            <Fragment key={fresh ? closed : 0}>{children}</Fragment>
          </Inside>
          {/* Last, so that opening the dialog does not select it. */}
          <form method="dialog">
            <Close type="submit" aria-label={text.home.close}>
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="M5 5l14 14M19 5L5 19" />
              </svg>
            </Close>
          </form>
        </Frame>
        {sticker}
      </Dialog>
    </>
  );
}
