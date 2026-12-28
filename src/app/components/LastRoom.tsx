import styled from "styled-components";

import { enterRoom } from "@/app/lib/router.ts";
import { text } from "@/app/text.ts";

import { Button } from "./ui.tsx";

const Back = styled(Button)`
  && {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    min-height: 3rem;
    padding: 0.35rem 1.1rem 0.4rem 0.8rem;
    border: var(--edge);
    background: var(--lilac);
    font-size: 1.12rem;
    font-weight: 700;
    line-height: 1.15;
    text-align: left;
  }
  && svg {
    flex: none;
    width: 1.5rem;
    height: 1.5rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.6;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  small {
    display: block;
    font-size: 0.85em;
    font-weight: 600;
  }
  /* A phone on its side needs the height for the rest. */
  @media (orientation: landscape) and (max-height: 34rem) {
    && {
      min-height: 2.3rem;
      padding-block: 0.15rem 0.2rem;
      font-size: 1rem;
    }
    small {
      display: none;
    }
  }
`;

type Props = {
  pin: string;
  /** Whether this browser opened the room, or only joined it. */
  hosted: boolean;
  disabled?: boolean;
  className?: string;
};

/** The way back for someone who left a room that may still be open. */
export const LastRoom = ({ pin, hosted, disabled, className }: Props) => (
  <Back
    className={className}
    disabled={disabled}
    aria-label={text.lastRoom.returnToRoom(pin)}
    onClick={() => enterRoom(`/${hosted ? "host" : "r"}/${pin}`)}
  >
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M9 4 4 9l5 5M4 9h10a5.5 5.5 0 0 1 0 11h-2" />
    </svg>
    <span>
      <small>{text.lastRoom.title}</small> {text.lastRoom.returnTo(pin)}
    </span>
  </Back>
);
