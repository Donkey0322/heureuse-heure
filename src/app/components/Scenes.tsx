import {
  useEffect,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
} from "react";
import styled, { keyframes } from "styled-components";

import type { ReactNode } from "react";

import {
  holdCurtain,
  leaveCurtain,
  readCurtain,
  readWaiting,
  SWEEP_MS,
  watchCurtain,
} from "@/app/lib/curtain.ts";
import { navigate } from "@/app/lib/router.ts";
import { readAsleepSince, watchAsleep } from "@/app/lib/server.ts";
import { text } from "@/app/text.ts";

import { look } from "./look.ts";
import { Button, ErrorNotice, Page, Title } from "./ui.tsx";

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
/** After this, someone may prefer to leave. */
const STUCK_MS = 10_000;

/** Becomes true when the component has been on screen this long. */
function useLate(ms: number) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), ms);
    return () => clearTimeout(timer);
  }, [ms]);
  return late;
}

/** The way out when a room does not connect. */
function LateHomeButton() {
  if (!useLate(STUCK_MS)) return null;
  return (
    <Button
      onClick={() => {
        leaveCurtain();
        navigate("/");
      }}
    >
      {text.backHome}
    </Button>
  );
}

const Loading = styled(Center)`
  animation: ${appear} 0.2s ease-out;
`;

const useCurtain = () =>
  useSyncExternalStore(watchCurtain, readCurtain, readCurtain);

const useAsleepSince = () =>
  useSyncExternalStore(watchAsleep, readAsleepSince, readAsleepSince);

/** A server usually starts within this time. */
const WAKE_MS = 60_000;
/** The hosting reports no progress, so the bar waits here for the answer. */
const ALMOST = 90;

const Tidy = styled.div`
  display: grid;
  justify-items: center;
  text-align: center;
  img {
    width: min(84vw, 36rem, 60svh);
    height: auto;
    animation: ${float} 3.5s ease-in-out infinite;
  }
  p {
    margin: 0.5rem 0 0;
    font-weight: 600;
  }
  /* The button comes later, and must not move what is there already. */
  > :last-child {
    min-height: 4.5rem;
  }
  button {
    margin-top: 1.4rem;
  }
`;

const Progress = styled.div`
  width: min(76vw, 24rem);
  height: 1.7rem;
  margin-top: 1.4rem;
  box-sizing: border-box;
  border: var(--edge);
  border-radius: 1rem;
  background: #fffdf6;
  box-shadow: var(--lift);
  > div {
    position: relative;
    min-width: 1.2rem;
    height: 100%;
    border-radius: 1rem;
    background: repeating-linear-gradient(
      120deg,
      var(--berry) 0 0.9rem,
      #ffb8d1 0.9rem 1.8rem
    );
  }
  svg {
    position: absolute;
    top: 50%;
    right: -1.3rem;
    width: 2.6rem;
    translate: 0 -54%;
    overflow: visible;
  }
`;

/** Shown while the server starts, counting from the moment it was asked to. */
function TidyingUp({ since, awake }: { since: number; awake: boolean }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const passed = Math.min(1, (now - since) / WAKE_MS);
  return (
    <Tidy>
      <img src="/tidying-up.webp" alt="" width={1200} height={588} />
      <Title as="p" role="status">
        {text.waking.title}
      </Title>
      <p>
        {text.waking.hint}
        <br />
        {passed < 1 ? text.waking.soon : text.waking.late}
      </p>
      <Progress aria-hidden="true">
        <div
          style={{
            width: `${awake ? 100 : passed * ALMOST}%`,
            transition: awake ? "width .35s ease-out" : "width 1s linear",
          }}
        >
          <svg viewBox="0 0 24 24">
            <path
              d="M12 2l3 6.4 7 .9-5.1 4.9 1.3 7L12 17.8l-6.2 3.4 1.3-7L2 9.3l7-.9z"
              fill="#ffd235"
              stroke="var(--ink)"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </Progress>
      <div>
        <LateHomeButton />
      </div>
    </Tidy>
  );
}

/** Shows that the server is starting, or else the children. */
function UnlessAsleep({ children }: { children: ReactNode }) {
  const now = useAsleepSince();
  // Once shown it stays, because the room still has to answer after that.
  const [since, setSince] = useState(now);
  if (now !== null && now !== since) setSince(now);
  return since === null ? (
    children
  ) : (
    <TidyingUp since={since} awake={now === null} />
  );
}

/** Shown until a room answers for the first time. */
export function Connecting() {
  const slow = useLate(QUICK_MS);
  // A closed curtain says the same already.
  const uncovered = useCurtain() === "open";
  useLayoutEffect(holdCurtain, []);
  return (
    <>
      {slow && uncovered && (
        <Loading>
          <UnlessAsleep>
            <Art $scene="star" />
            <Title role="status">{text.connecting}</Title>
            <Dots aria-hidden="true">
              <i />
              <i />
              <i />
            </Dots>
            <LateHomeButton />
          </UnlessAsleep>
        </Loading>
      )}
    </>
  );
}

const Disconnected = () => (
  <Loading role="status">
    <Art $scene="offline" />
    <Title>{text.disconnected}</Title>
    {text.reconnecting}
    <Dots aria-hidden="true">
      <i />
      <i />
      <i />
    </Dots>
  </Loading>
);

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
          <UnlessAsleep>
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
          </UnlessAsleep>
        </Upright>
      </div>
    </Cover>
  );
}

/** Lies over the top edge, so that nothing moves under a thumb. */
const OfflineBadge = styled.div`
  position: fixed;
  top: 0.3rem;
  left: 50%;
  z-index: 5;
  transform: translateX(-50%);
  padding: 0.1rem 0.9rem;
  border: var(--edge);
  border-radius: 2rem;
  background: #f4e6ff;
  font-size: 0.85rem;
  font-weight: 700;
  white-space: nowrap;
  /* The round is shown in the middle, so a wide screen has it by the home icon. */
  @media (min-width: 48rem) {
    top: 1.4rem;
    left: calc(4vw + max(44px, 2.8rem) + 0.6rem);
    transform: none;
  }
  @media (min-width: 75rem) {
    left: calc(2vw + max(44px, 2.8rem) + 0.6rem);
  }
  /* A phone on its side has the round there, and room only at the bottom. */
  @media (orientation: landscape) and (max-height: 34rem) {
    top: auto;
    bottom: 0.1rem;
    left: 50%;
    transform: translateX(-50%);
  }
`;

/** Changing between Wi-Fi and mobile data usually takes less than this. */
const PATIENCE_MS = 3000;
/** Long enough to be read, even when the connection returns at once. */
const READABLE_MS = 1000;

type RoomConnectionProps = {
  online: boolean;
  /** A turn stays on screen whatever happens, because its clock runs on. */
  playing: boolean;
  children: ReactNode;
};

/** Covers a room only when its connection stays away between turns. */
export function RoomConnection({
  online,
  playing,
  children,
}: RoomConnectionProps) {
  const [lostAt, setLostAt] = useState<number | null>(null);
  const lost = lostAt !== null && !playing;
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (online && lostAt !== null) {
      timer = setTimeout(
        () => setLostAt(null),
        lostAt + READABLE_MS - Date.now()
      );
    } else if (!online && !playing && lostAt === null) {
      timer = setTimeout(() => setLostAt(Date.now()), PATIENCE_MS);
    }
    return () => clearTimeout(timer);
  }, [online, playing, lostAt]);
  return (
    <>
      {lost && <Disconnected />}
      {!lost && !online && (
        <OfflineBadge role="status">{text.offline}</OfflineBadge>
      )}
      {/* Hidden rather than removed, so that unsent text survives. */}
      <div hidden={lost}>{children}</div>
    </>
  );
}

const Puppy = styled.img.attrs({ src: "/puzzled.webp", alt: "" })`
  display: block;
  width: min(48vw, 14rem, 26svh);
  margin: 0 auto;
  animation: ${float} 3.5s ease-in-out infinite;
`;

export function Problem({
  message,
  children,
}: {
  message?: string;
  children?: ReactNode;
}) {
  return (
    <Page>
      <Center>
        {message ? (
          <>
            <Puppy />
            <ErrorNotice>{message}</ErrorNotice>
          </>
        ) : (
          <>
            <Art $scene="lost" />
            <Title>{text.pageNotFound}</Title>
          </>
        )}
        {children ?? (
          <Button onClick={() => navigate("/")}>{text.backHome}</Button>
        )}
      </Center>
    </Page>
  );
}
