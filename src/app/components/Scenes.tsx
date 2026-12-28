import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
} from "react";
import styled, { keyframes } from "styled-components";
import {
  holdCurtain,
  leaveCurtain,
  readCurtain,
  SWEEP_MS,
  watchCurtain,
} from "../lib/curtain.ts";
import { navigate } from "../lib/router.ts";
import { text } from "../text.ts";
import { look } from "./look.ts";
import { Button, ErrorNotice, Page, Title } from "./ui.tsx";

const positions = {
  trophy: "0 0", star: "50% 0",
  lost: "0 100%", waiting: "50% 100%", offline: "100% 100%",
};

const float = keyframes`
  50% { transform: translateY(-3%) rotate(1deg); }
`;

export const Art = styled.div<{ $scene: keyof typeof positions }>`
  width: min(75vw, 22rem, 42svh);
  aspect-ratio: 1;
  background: url(/scenes.webp) ${({ $scene }) => positions[$scene]} / 300% 200% no-repeat;
  animation: ${float} 3.5s ease-in-out infinite;
`;

const Center = styled.div`
  min-height: 89svh;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  text-align: center;
  gap: .9rem;
  button { margin-top: .5rem; }
`;

const bounce = keyframes`
  50% { transform: translateY(-.6rem); }
`;

const Dots = styled.div`
  display: flex;
  gap: .8rem;
  margin-top: .75rem;
  i {
    width: 1rem;
    aspect-ratio: 1;
    border: var(--edge);
    border-radius: 50%;
    background: var(--berry);
    animation: ${bounce} .9s ease-in-out infinite;
  }
  i:nth-child(2) { background: var(--lemon); animation-delay: .15s; }
  i:last-child { background: var(--lilac); animation-delay: .3s; }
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
  animation: ${appear} .2s ease-out;
`;

const useCurtain = () =>
  useSyncExternalStore(watchCurtain, readCurtain, readCurtain);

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
          <Art $scene="star" />
          <Title role="status">{text.connecting}</Title>
          <Dots aria-hidden="true"><i /><i /><i /></Dots>
          <LateHomeButton />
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
    <Dots aria-hidden="true"><i /><i /><i /></Dots>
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
    animation: ${({ $opening }) => ($opening ? sweepOut : sweepIn)} ${SWEEP_MS}ms
      ${({ $opening }) => ($opening ? "ease-in" : "ease-out")} both;
  }
`;

/** Its words appear only when the next page keeps everyone waiting. */
const Wait = styled.div`
  position: relative;
  rotate: 8deg;
  > :last-child {
    position: absolute;
    top: 100%;
    left: 50%;
    translate: -50%;
    display: grid;
    justify-items: center;
    white-space: nowrap;
    animation: ${appear} .3s ease-out 1.4s both;
  }
  p { font-weight: 700; }
  button { margin-top: 1.4rem; }
  /* Leaves room for the words on a phone held sideways. */
  @media (max-height: 30rem) { translate: 0 -4.5rem; }
`;

/** Covers one page while it changes into the next. */
export function Curtain() {
  const curtain = useCurtain();
  if (curtain === "open") return null;
  return (
    <Cover $opening={curtain === "opening"}>
      <div>
        <Wait>
          <Art $scene="star" />
          <div>
            <Title as="p" role="status">{text.connecting}</Title>
            <Dots aria-hidden="true"><i /><i /><i /></Dots>
            <LateHomeButton />
          </div>
        </Wait>
      </div>
    </Cover>
  );
}

/** Lies over the top edge, so that nothing moves under a thumb. */
const OfflineBadge = styled.div`
  position: fixed;
  top: .3rem;
  left: 50%;
  z-index: 5;
  transform: translateX(-50%);
  padding: .1rem .9rem;
  border: var(--edge);
  border-radius: 2rem;
  background: #f4e6ff;
  font-size: .85rem;
  font-weight: 700;
  white-space: nowrap;
  /* The round is shown in the middle, and a wide screen has free corners. */
  @media (min-width: 48rem) { top: 1rem; left: 1rem; transform: none; }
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
export function RoomConnection({ online, playing, children }: RoomConnectionProps) {
  const [lostAt, setLostAt] = useState<number | null>(null);
  const lost = lostAt !== null && !playing;
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (online && lostAt !== null) {
      timer = setTimeout(() => setLostAt(null), lostAt + READABLE_MS - Date.now());
    } else if (!online && !playing && lostAt === null) {
      timer = setTimeout(() => setLostAt(Date.now()), PATIENCE_MS);
    }
    return () => clearTimeout(timer);
  }, [online, playing, lostAt]);
  return (
    <>
      {lost && <Disconnected />}
      {!lost && !online && <OfflineBadge role="status">{text.offline}</OfflineBadge>}
      {/* Hidden rather than removed, so that unsent text survives. */}
      <div hidden={lost}>{children}</div>
    </>
  );
}

export const Puppy = styled.img.attrs({ src: "/puzzled.webp", alt: "" })`
  display: block;
  width: min(48vw, 14rem, 26svh);
  margin: 0 auto;
  animation: ${float} 3.5s ease-in-out infinite;
`;

export function Problem({ message, children }: { message?: string; children?: ReactNode }) {
  return (
    <Page>
      <Center>
        {message ? (
          <><Puppy /><ErrorNotice>{message}</ErrorNotice></>
        ) : (
          <><Art $scene="lost" /><Title>{text.pageNotFound}</Title></>
        )}
        {children ?? <Button onClick={() => navigate("/")}>{text.backHome}</Button>}
      </Center>
    </Page>
  );
}
