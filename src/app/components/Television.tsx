import styled, { css, keyframes } from "styled-components";

import type { ReactNode } from "react";

import { widthOf } from "@/utils/text.ts";

import { text } from "@/app/text.ts";

const peek = keyframes`
  0%, 66%, 100% { transform: rotate(0); }
  76%, 86% { transform: rotate(-7deg) translateY(-0.3rem); }
`;
const pop = keyframes`
  from { transform: scale(0.6) rotate(6deg); }
  60% { transform: scale(1.1) rotate(-2deg); }
`;

const Case = styled.div<{ $friends: boolean }>`
  position: relative;
  max-width: 19rem;
  height: clamp(7.75rem, 21svh, 10.75rem);
  /* Leaves room above for the friends, and below for the feet. */
  margin: ${({ $friends }) => ($friends ? "min(5.2rem, 9svh)" : "1.5rem")} auto
    2.4rem;
  padding: 0.6rem;
  border: var(--edge);
  border-radius: 1.6rem;
  background: var(--lilac);
  box-shadow: 0 0.3rem var(--ink);

  /* The feet. */
  &::before,
  &::after {
    content: "";
    position: absolute;
    top: 100%;
    margin-top: 0.4rem;
    width: 2.1rem;
    height: 0.75rem;
    border-radius: 0 0 0.55rem 0.55rem;
    background: var(--ink);
  }
  &::before {
    left: 17%;
  }
  &::after {
    right: 17%;
  }
`;

const Screen = styled.div<{ $off: boolean }>`
  height: 100%;
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 0.5rem;
  overflow: hidden;
  border: var(--edge);
  border-radius: 1.05rem;
  background: ${({ $off }) =>
    $off
      ? "radial-gradient(circle at 50% 45%, #6d4568, #3b1c33 75%)"
      : "#fff8e9 url(/waves.svg) center / 100% 100%"};
  p {
    margin: 0;
    font-size: 0.95rem;
    font-weight: 600;
  }
  b {
    letter-spacing: 0.09em;
  }
  img {
    height: clamp(5rem, 14.5svh, 7.3rem);
  }
`;

const Friend = styled.i<{ $right?: boolean }>`
  position: absolute;
  bottom: calc(100% - 1.6rem);
  ${({ $right }) => ($right ? "right" : "left")}: 7%;
  width: 7rem;
  aspect-ratio: 1;
  /* The paws rest on the television. */
  clip-path: inset(-20% -20% 21% -20%);
  pointer-events: none;
  &::before {
    content: "";
    position: absolute;
    inset: 0;
    background: url(/friends.webp)
      ${({ $right }) => ($right ? "right" : "left")} center / 200% auto
      no-repeat;
    transform-origin: 50% 75%;
    animation: ${peek} var(--peek, 6s)
      ${({ $right }) => ($right ? "-3s" : "0s")} ease-in-out infinite;
  }
`;

/** As wide as the screen, or the slip would be a share of its own width. */
export const Place = styled.div`
  display: grid;
  justify-items: center;
  width: 100%;
`;

const Slip = styled.div<{ $empty: boolean }>`
  min-width: 9.4rem;
  max-width: 94%;
  padding: 0.4rem 1.1rem 0.45rem;
  overflow: hidden;
  border: var(--edge);
  border-radius: 0.95rem;
  background: var(--lemon);
  box-shadow: var(--lift);
  font-weight: 700;
  line-height: 2.3rem;
  text-overflow: ellipsis;
  white-space: nowrap;
  rotate: -3deg;
  ${({ $empty }) =>
    $empty
      ? css`
          border-style: dashed;
          border-color: #a08d98;
          background: #fffdf6;
          box-shadow: none;
          color: #76596e;
        `
      : css`
          animation: ${pop} 0.35s ease-out;
        `}
`;

/** A nickname the way it lands on the big screen, or the place it will take. */
export function NameCard({ nickname }: { nickname: string }) {
  const name = nickname || text.join.nobody;
  return (
    <Slip
      key={nickname ? "name" : "empty"}
      $empty={!nickname}
      style={{ fontSize: `${Math.min(1.9, 12.5 / widthOf(name))}rem` }}
    >
      {name}
    </Slip>
  );
}

type TelevisionProps = {
  children: ReactNode;
  /** The two of them look over the top. `--peek` sets how often they move. */
  friends?: boolean;
  /** Nothing is on any more. */
  off?: boolean;
  /** Stands out over the edge. */
  sticker?: ReactNode;
};

/** The big screen, small enough for a phone. */
export const Television = ({
  children,
  friends = true,
  off = false,
  sticker,
}: TelevisionProps) => (
  <Case $friends={friends}>
    {friends && (
      <>
        <Friend />
        <Friend $right />
      </>
    )}
    <Screen $off={off}>{children}</Screen>
    {sticker}
  </Case>
);
