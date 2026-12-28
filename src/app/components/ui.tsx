import styled, { createGlobalStyle, keyframes } from "styled-components";

import type { Rejected } from "@/types/protocol.ts";
import type { ReactNode } from "react";

import { navigate } from "@/app/lib/router.ts";
import { text } from "@/app/text.ts";

import { look } from "./look.ts";

const Background = styled.main`
  ${look}
  min-height: 100dvh;
  padding: clamp(1rem, 3vh, 3rem) 4vw 1.5rem;
  background: #fff8e9 url(/waves.svg) center / 100% 100% no-repeat;
  position: relative;
  isolation: isolate;
  &::before,
  &::after {
    content: "";
    position: absolute;
    width: clamp(1rem, 2.6vw, 3rem);
    aspect-ratio: 1;
    background: #ffd235;
    clip-path: polygon(
      50% 0,
      65% 32%,
      100% 38%,
      75% 62%,
      81% 98%,
      50% 80%,
      18% 98%,
      24% 62%,
      0 38%,
      34% 32%
    );
    transform: rotate(14deg);
    z-index: -1;
  }
  &::before {
    top: 4%;
    left: 24%;
  }
  &::after {
    bottom: 2%;
    right: 22%;
    transform: rotate(-15deg);
  }
  /* On a phone the text needs the width, so the decoration stays in the corners. */
  @media (max-width: 48rem) {
    background:
      url(/waves-top.svg) top / 100% 4.75rem no-repeat,
      url(/waves-bottom.svg) bottom / 100% 6rem no-repeat,
      #fff8e9;
    &::before,
    &::after {
      display: none;
    }
  }
  overflow-wrap: anywhere;
  &,
  * {
    box-sizing: border-box;
    min-width: 0;
  }
  summary {
    cursor: pointer;
    font-weight: 600;
  }
  p {
    margin: 0.65rem 0;
  }
  h1 {
    text-align: center;
    text-wrap: balance;
  }
  h1 + p {
    text-align: center;
  }

  a {
    color: #743cb5;
    font-weight: 600;
  }

  *:focus-visible {
    outline: 3px solid #743cb5;
    outline-offset: 2px;
  }
`;

const Content = styled.div<{ $wide: boolean }>`
  max-width: ${({ $wide }) => ($wide ? "70rem" : "36rem")};
  margin: 0 auto;
`;

/**
 * For pages that usually fill a TV. Everything is sized in rem, so this alone
 * makes it readable from afar.
 */
export const LargeText = createGlobalStyle`
  html { font-size: clamp(16px, min(1.4vw, 2.25vh), 48px); }
`;

const Navigation = styled.nav<{ $beside: boolean }>`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: -0.5rem 0 0.5rem;
  a {
    display: block;
    transition: transform 0.16s;
  }
  a:hover {
    transform: rotate(-7deg) scale(1.06);
  }
  img {
    display: block;
    width: max(44px, 2.8rem);
  }
  ${({ $beside }) =>
    $beside &&
    `
    position: absolute;
    inset: calc(clamp(1rem, 3vh, 3rem) - 0.5rem) 4vw auto;
    z-index: 6;
    margin: 0;
  `}
  @media (min-width: 75rem) {
    position: absolute;
    inset: 1rem 2vw auto;
    z-index: 6;
    margin: 0;
    pointer-events: none;
    > * {
      pointer-events: auto;
    }
  }
`;

type PageProps = {
  children: ReactNode;
  wide?: boolean;
  action?: ReactNode;
  /** Leaves out the way home and the action. */
  bare?: boolean;
  /** Puts the way home beside a short heading, also where space is scarce. */
  beside?: boolean;
};

export const Page = ({
  children,
  wide = false,
  action,
  bare = false,
  beside = false,
}: PageProps) => (
  <Background>
    {!bare && (
      <Navigation $beside={beside}>
        <a
          href="/"
          aria-label={text.backHome}
          onClick={(event) => {
            if (
              event.metaKey ||
              event.ctrlKey ||
              event.shiftKey ||
              event.altKey
            )
              return;
            event.preventDefault();
            navigate("/");
          }}
        >
          <img src="/favicon.svg" alt="" />
        </a>
        {action}
      </Navigation>
    )}
    <Content $wide={wide}>{children}</Content>
  </Background>
);

export const Friends = styled.div`
  position: relative;
  &::before,
  &::after {
    content: "";
    position: absolute;
    pointer-events: none;
    background: url(/friends.webp) left center / 200% auto no-repeat;
    width: var(--friend-size, 9rem);
    aspect-ratio: 1;
    bottom: -25%;
    right: 91%;
  }
  &::after {
    background-position: right center;
    right: auto;
    left: 91%;
  }
`;

export const Title = styled.h1`
  margin: 0;
  font-size: clamp(2rem, 8vw, 3.25rem);
  line-height: 1.2;
`;

export const Card = styled.section`
  padding: 1rem;
  background: #fffdf6;
  box-shadow: var(--lift);
  border: var(--edge);
  border-radius: 1.25rem;

  h2 {
    margin: 0 0 0.5rem;
  }
`;

export const Columns = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
  gap: 1rem;
  align-items: start;
  margin-top: 1.5rem;
`;

export const Button = styled.button`
  min-height: 3rem;
  padding: 0.5rem 1.5rem;
  border: var(--edge);
  border-radius: 1rem;
  background: var(--lemon);
  box-shadow: var(--lift);
  color: var(--ink);
  font: inherit;
  font-weight: 700;
  cursor: pointer;
  transition:
    transform 0.14s ease,
    box-shadow 0.14s ease;
  @media (hover: hover) {
    &:enabled:hover {
      transform: translateY(-2px);
      box-shadow: 0 calc(0.25rem + 2px) var(--ink);
    }
  }
  &:enabled:active {
    transform: translateY(0.22rem);
    box-shadow: none;
  }
  &:disabled {
    background: #e6dee4;
    color: #705b67;
    cursor: default;
    box-shadow: none;
  }
`;

export const Arrow = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24">
    <path d="M4 12h16M13 5l7 7-7 7" />
  </svg>
);

export const PlainButton = styled(Button)`
  width: 100%;
  min-height: 2.75rem;
  padding: 0.25rem 0.6rem;
  background: #fff;
  font-weight: 600;
  overflow-wrap: anywhere;
`;

export const Field = styled.label`
  display: block;
  margin-bottom: 1rem;
  font-weight: 600;

  input {
    display: block;
    box-sizing: border-box;
    width: 100%;
    min-height: 3rem;
    margin-top: 0.25rem;
    padding: 0.5rem 0.75rem;
    border: var(--edge);
    border-radius: 0.5rem;
    background-color: #fff;
    color: var(--ink);
    font: inherit;
  }

  small {
    display: block;
    color: #605069;
    &[role="alert"] {
      color: #a40d40;
      font-weight: 600;
    }
    font-weight: 400;
  }
`;

const nudge = keyframes`
  25%, 75% { transform: translateX(-3px); }
  50% { transform: translateX(3px); }
`;

const Notice = styled.p`
  padding: 0.75rem 1rem;
  border-left: 4px solid #743cb5;
  background: #f4e6ff;
  border-radius: 0.5rem;
  &[role="alert"] {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    text-align: left;
    background: #ffe2ea;
    border-color: #ad1d53;
    animation: ${nudge} 0.28s ease-out;
    &::before {
      content: "!" / "";
      text-align: center;
      font-weight: 700;
      color: white;
      background: #ad1d53;
      border-radius: 50%;
      border: var(--edge);
      flex: 0 0 1.55em;
      line-height: 1.55;
    }
  }
`;

export const ErrorNotice = ({ children }: { children: ReactNode }) => (
  <Notice role="alert">{children}</Notice>
);

export const StatusNotice = ({ children }: { children: ReactNode }) => (
  <Notice role="status">{children}</Notice>
);

/** Explains why the server refused a command. Renders nothing without one. */
export const RejectionNotice = ({
  rejection,
}: {
  rejection: Rejected | null;
}) =>
  rejection && (
    <ErrorNotice>{text.error(rejection.code, rejection.details)}</ErrorNotice>
  );
