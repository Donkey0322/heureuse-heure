import styled, { css, keyframes } from "styled-components";

import type { Rejected } from "@/types/protocol.ts";

import { text } from "@/app/text.ts";

import { burst } from "./burst.ts";

const nudge = keyframes`
  25%, 75% { transform: translateX(-4px); }
  50% { transform: translateX(4px); }
`;

/** Where the height is needed for something else, if the width allows it. */
const oneLine = css`
  && {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    column-gap: 0.6rem;
    padding-block: 0.4rem 0.45rem;
  }
  && svg {
    width: 2.6rem;
  }
`;

/** Without a shadow, as only buttons and cards have one. */
const Slip = styled.div<{ $large: boolean; $flat: boolean }>`
  position: relative;
  box-sizing: border-box;
  width: fit-content;
  max-width: calc(100% - 1rem);
  margin: 1.1rem auto 0;
  padding: 0.55rem 1.1rem 0.6rem 2.2rem;
  border: var(--edge);
  border-radius: 1.1rem;
  background: #fffdf6;
  color: var(--ink);
  font-size: 1rem;
  font-weight: 600;
  line-height: 1.2;
  text-align: left;
  /* Makes up for the sticker, which hangs over the side. */
  translate: 0.45rem;
  animation: ${nudge} 0.32s ease-out;
  && svg {
    position: absolute;
    top: 50%;
    left: -1.15rem;
    width: 3.1rem;
    height: auto;
    translate: 0 -50%;
    rotate: -10deg;
  }
  strong {
    display: block;
    font-size: 1.12em;
    font-weight: 700;
    text-wrap: balance;
  }
  span {
    display: block;
    color: #6d4b64;
  }
  ${({ $large }) =>
    $large &&
    css`
      @media (min-width: 60rem) and (min-height: 35rem) {
        padding: 0.7rem 1.8rem 0.75rem 3.2rem;
        font-size: 1.3rem;
        && svg {
          left: -1.5rem;
          width: 4.2rem;
        }
      }
    `}
  @media (orientation: landscape) and (max-height: 34rem) {
    ${oneLine}
  }
  ${({ $flat }) =>
    $flat &&
    css`
      @media (min-width: 40rem) {
        ${oneLine}
      }
    `}
`;

const star = burst(12);

type Props = {
  /** What went wrong. */
  title: string;
  /** What to do now. */
  hint: string;
  /** Readable from afar on a TV. */
  large?: boolean;
  /** On one line wherever that fits. */
  flat?: boolean;
  className?: string;
};

export const ErrorNotice = ({
  title,
  hint,
  large = false,
  flat = false,
  className,
}: Props) => (
  <Slip role="alert" $large={large} $flat={flat} className={className}>
    <svg aria-hidden="true" viewBox="-64 -64 128 128">
      <polygon
        points={star}
        fill="#d3265f"
        stroke="var(--ink)"
        strokeWidth={7}
        strokeLinejoin="round"
      />
      <path
        d="M0-28V6M0 27v.5"
        stroke="#fff"
        strokeWidth={14}
        strokeLinecap="round"
      />
    </svg>
    <strong>{title}</strong> <span>{hint}</span>
  </Slip>
);

/** Explains why the server refused a command. Renders nothing without one. */
export const RejectionNotice = ({
  rejection,
}: {
  rejection: Rejected | null;
}) =>
  rejection && (
    <ErrorNotice large {...text.error(rejection.code, rejection.details)} />
  );
