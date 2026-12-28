import styled from "styled-components";

import type { ErrorCode } from "@/types/protocol.ts";
import type { ReactNode } from "react";

import { text } from "@/app/text.ts";

import { Television } from "./Television.tsx";
import { LargeText, Page } from "./ui.tsx";

const Layout = styled.div`
  display: grid;
  align-content: center;
  max-width: 24rem;
  min-height: calc(100svh - clamp(1rem, 3vh, 3rem) - 1.5rem);
  margin: 0 auto;
  padding: 0 0.5rem;
  text-align: center;
  h1 {
    margin: 0;
    font-size: clamp(2rem, 10vw, 2.6rem);
    line-height: 1.08;
  }
  h1 + p {
    margin: 0.5rem 0 0;
    font-size: 1.2rem;
    font-weight: 600;
  }
  @media (min-width: 48rem), (orientation: landscape) {
    grid-template-columns: 19rem auto;
    align-items: center;
    justify-content: center;
    gap: 3rem;
    max-width: none;
    text-align: left;
    h1,
    h1 + p {
      text-align: left;
    }
  }
  /* A TV. The television on it grows with everything else. */
  @media (min-width: 60rem) and (min-height: 35rem) {
    grid-template-columns: auto auto;
    gap: 3.5rem;
    > :first-child {
      width: 19rem;
      zoom: 1.6;
    }
    h1 {
      max-width: 5.7em;
      font-size: 3.6rem;
    }
    h1 + p {
      font-size: 1.6rem;
    }
  }
`;

const Bye = styled.strong`
  max-width: 5em;
  color: var(--lemon);
  font-size: 2.3rem;
  line-height: 1.05;
  text-align: center;
`;

const Actions = styled.div`
  display: grid;
  gap: 0.9rem;
  margin-top: 1.7rem;
  button {
    min-height: 3.75rem;
    border-radius: 1.2rem;
    font-size: 1.4rem;
  }
  button + button {
    min-height: 2.75rem;
    border-radius: 1rem;
    background: #fffdf6;
    font-size: 1.1rem;
  }
  @media (min-width: 48rem), (orientation: landscape) {
    justify-items: start;
  }
`;

type Props = {
  /** Why this device is no longer in the room. */
  reason: ErrorCode;
  /** The buttons, with the most likely one first. */
  children: ReactNode;
};

/** A room that has closed is the end of a good evening, and not a mistake. */
export function RoomEnded({ reason, children }: Props) {
  const over = reason === "ROOM_EXPIRED";
  return (
    <Page wide beside>
      <LargeText />
      <Layout>
        <div>
          <Television friends={over} off={over}>
            {over ? (
              <Bye>{text.ended.bye}</Bye>
            ) : (
              <img src="/puzzled.webp" alt="" />
            )}
          </Television>
        </div>
        <div>
          <div role="alert">
            <h1>{over ? text.ended.closed : text.ended.notInRoom}</h1>
            <p>{over ? text.ended.thanks : text.ended.joinAgain}</p>
          </div>
          <Actions>{children}</Actions>
        </div>
      </Layout>
    </Page>
  );
}
