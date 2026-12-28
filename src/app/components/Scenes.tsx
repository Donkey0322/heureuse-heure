import { useLayoutEffect, useState, useSyncExternalStore } from "react";
import styled, { keyframes } from "styled-components";

import {
  holdCurtain,
  readCurtain,
  readWaiting,
  SWEEP_MS,
  watchCurtain,
} from "@/app/lib/curtain.ts";
import { readAsleepSince, watchAsleep } from "@/app/lib/server.ts";
import { useLate } from "@/app/lib/useLate.ts";
import { text } from "@/app/text.ts";

import { LateHomeButton } from "./LateHomeButton.tsx";
import { look } from "./look.ts";
import { TidyingUp } from "./TidyingUp.tsx";
import { Title } from "./ui.tsx";

const positions = {
  trophy: "0 0",
  star: "50% 0",
  bowl: "100% 0",
  lost: "0 100%",
  waiting: "50% 100%",
  offline: "100% 100%",
};

const float = keyframes`
  50% { transform: translateY(-3%) rotate(1deg); }
`;

export const Art = styled.div<{ $scene: keyof typeof positions }>`
  width: min(75vw, 22rem, 42svh);
  aspect-ratio: 1;
  background: url(/scenes.webp) ${({ $scene }) => positions[$scene]} / 300% 200%
    no-repeat;
  animation: ${float} 3.5s ease-in-out infinite;
`;

const Center = styled.div`
  min-height: 89svh;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  text-align: center;
  gap: 0.9rem;
  button {
    margin-top: 0.5rem;
  }
`;

const bounce = keyframes`
  50% { transform: translateY(-.6rem); }
`;

export const Dots = styled.div`
  display: flex;
  gap: 0.8rem;
  margin-top: 0.75rem;
  i {
    width: 1rem;
    aspect-ratio: 1;
    border: var(--edge);
    border-radius: 50%;
    background: var(--berry);
    animation: ${bounce} 0.9s ease-in-out infinite;
  }
  i:nth-child(2) {
    background: var(--lemon);
    animation-delay: 0.15s;
  }
  i:last-child {
    background: var(--lilac);
    animation-delay: 0.3s;
  }
`;

const appear = keyframes`from { opacity: 0; } to { opacity: 1; }`;

/** A connection usually takes less than this. */
const QUICK_MS = 500;

const Loading = styled(Center)`
  animation: ${appear} 0.2s ease-out;
`;

const useCurtain = () =>
  useSyncExternalStore(watchCurtain, readCurtain, readCurtain);

const useAsleepSince = () =>
  useSyncExternalStore(watchAsleep, readAsleepSince, readAsleepSince);

/** When the server began to start, or null if it was awake all along. */
function useWaking() {
  const now = useAsleepSince();
  // Once known it stays, because the room still has to answer after that.
  const [since, setSince] = useState(now);
  if (now !== null && now !== since) setSince(now);
  return since === null ? null : { since, awake: now === null };
}

const sweepIn = keyframes`from { transform: translate(105%, 10%) rotate(-12deg); }`;
const sweepOut = keyframes`to { transform: translate(-105%, -10%) rotate(-12deg); }`;

const Cover = styled.div<{ $opening: boolean }>`
  ${look}
  position: fixed;
  inset: 0;
  z-index: 10;
  overflow: hidden;
  > div {
    position: absolute;
    /* Leave room for the angled wave edges on wide and tall screens. */
    inset: min(-30%, -11vw) min(-24%, -14vh);
    display: grid;
    place-items: center;
    background: url(/sweep.svg) center / 100% 100%;
    transform: rotate(-8deg);
    animation: ${({ $opening }) => ($opening ? sweepOut : sweepIn)}
      ${SWEEP_MS}ms ${({ $opening }) => ($opening ? "ease-in" : "ease-out")}
      both;
  }
`;

/** Undoes the turn of the curtain around it. */
const Upright = styled.div`
  rotate: 8deg;
`;

function SlowConnection() {
  const waking = useWaking();
  if (waking) {
    return (
      <Cover $opening={false}>
        <div>
          <Upright>
            <TidyingUp {...waking} />
          </Upright>
        </div>
      </Cover>
    );
  }
  return (
    <Loading>
      <Art $scene="star" />
      <Title role="status">{text.connecting}</Title>
      <Dots aria-hidden="true">
        <i />
        <i />
        <i />
      </Dots>
      <LateHomeButton />
    </Loading>
  );
}

/** Shown until a room answers for the first time. */
export function Connecting() {
  const slow = useLate(QUICK_MS);
  // A closed curtain says the same already.
  const uncovered = useCurtain() === "open";
  useLayoutEffect(holdCurtain, []);
  return <>{slow && uncovered && <SlowConnection />}</>;
}

/** Its words appear only when the next page keeps everyone waiting. */
const Wait = styled.div`
  position: relative;
  > :last-child {
    position: absolute;
    top: 100%;
    left: 50%;
    translate: -50%;
    display: grid;
    justify-items: center;
    white-space: nowrap;
    animation: ${appear} 0.3s ease-out 1.4s both;
  }
  p {
    font-weight: 700;
  }
  button {
    margin-top: 1.4rem;
  }
  /* Leaves room for the words on a phone held sideways. */
  @media (max-height: 30rem) {
    translate: 0 -4.5rem;
  }
`;

function WhileCovered() {
  const waking = useWaking();
  if (waking) return <TidyingUp {...waking} />;
  return (
    <Wait>
      <Art $scene="star" />
      <div>
        <Title as="p" role="status">
          {text.connecting}
        </Title>
        <Dots aria-hidden="true">
          <i />
          <i />
          <i />
        </Dots>
        <LateHomeButton />
      </div>
    </Wait>
  );
}

/** Covers one page while it changes into the next. */
export function Curtain() {
  const curtain = useCurtain();
  const waiting = useSyncExternalStore(watchCurtain, readWaiting, readWaiting);
  const asleep = useAsleepSince() !== null;
  // The curtain does not move for people who asked for less motion, but
  // nobody should wait this long without knowing why.
  if (curtain === "open" && !(waiting && asleep)) return null;
  return (
    <Cover $opening={curtain === "opening"}>
      <div>
        <Upright>
          <WhileCovered />
        </Upright>
      </div>
    </Cover>
  );
}
