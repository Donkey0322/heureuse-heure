import styled from "styled-components";

import type { ErrorCode } from "@/types/protocol.ts";
import type { ReactNode } from "react";

import { text } from "@/app/text.ts";

import { Notice } from "./Notice.tsx";
import { Television } from "./Television.tsx";

const Bye = styled.strong`
  max-width: 5em;
  color: var(--lemon);
  font-size: 2.3rem;
  line-height: 1.05;
  text-align: center;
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
  const [title, hint] = over
    ? [text.ended.closed, text.ended.thanks]
    : reason === "REMOVED"
      ? [text.ended.removed, text.ended.removedHint]
      : [text.ended.notInRoom, text.ended.joinAgain];
  return (
    <Notice
      picture={
        <Television friends={over} off={over}>
          {over ? (
            <Bye>{text.ended.bye}</Bye>
          ) : (
            <img src="/puzzled.webp" alt="" />
          )}
        </Television>
      }
      title={title}
      hint={hint}
    >
      {children}
    </Notice>
  );
}
