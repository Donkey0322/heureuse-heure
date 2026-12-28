import { useEffect, useState } from "react";
import styled, { keyframes } from "styled-components";

import type { ReactNode } from "react";

import { useLate } from "@/app/lib/useLate.ts";
import { text } from "@/app/text.ts";

import { Art, Dots } from "./Scenes.tsx";

const appear = keyframes`from { opacity: 0; } to { opacity: 1; }`;

/** Fills a phone from top to bottom, and stands in the middle of a TV. */
const Lost = styled.section`
  display: flex;
  flex-direction: column;
  gap: clamp(0.6rem, 1.7svh, 0.9rem);
  max-width: 30rem;
  /* What the padding of the page leaves. */
  min-height: calc(100svh - clamp(1rem, 3vh, 3rem) - 1.5rem);
  margin: 0 auto;
  animation: ${appear} 0.2s ease-out;
  @media (min-width: 48rem), (orientation: landscape) {
    justify-content: center;
    max-width: 50rem;
  }
  /* A TV, where the way home may stand above this. */
  @media (min-width: 60rem) and (min-height: 35rem) {
    max-width: 58rem;
    min-height: calc(100svh - clamp(1rem, 3vh, 3rem) - 5rem);
  }
`;

const Game = styled.div`
  width: fit-content;
  margin: 0 auto;
  padding: 0.1rem 1.1rem;
  margin-top: clamp(0rem, 1.4svh, 0.8rem);
  border: var(--edge);
  border-radius: 2rem;
  background: var(--lemon);
  font-size: 1.2rem;
  font-weight: 700;
  @media (min-width: 48rem), (orientation: landscape) {
    display: none;
  }
`;

const Card = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  border: var(--edge);
  border-radius: 1.75rem;
  background: #ece1f7;
  box-shadow: 0 0.35rem var(--ink);
  text-align: center;
  overflow: hidden;
  > :first-child {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 1rem;
  }
  h1 {
    margin: 0;
    font-size: clamp(1.9rem, 10vw, 2.55rem);
    line-height: 1.05;
  }
  && p {
    margin: 0.6rem 0 0;
    font-size: 1.2rem;
    font-weight: 600;
    line-height: 1.35;
    text-align: inherit;
  }
  @media (min-width: 48rem), (orientation: landscape) {
    flex: none;
    text-align: left;
    > :first-child {
      flex-direction: row;
      gap: 1.75rem;
      padding: 1.75rem 2.25rem;
    }
    h1 {
      text-align: left;
      font-size: 2.6rem;
    }
  }
  @media (min-width: 60rem) and (min-height: 35rem) {
    > :first-child {
      gap: 2.5rem;
      padding: 2.75rem 2.5rem;
    }
    h1 {
      font-size: 3.4rem;
    }
    && p {
      font-size: 1.6rem;
    }
  }
`;

const Unplugged = styled(Art)`
  flex: none;
  width: min(17rem, 34svh);
  /* The picture has room above and below, which the text can use. */
  margin-block: -2.2rem -1rem;
  @media (min-width: 48rem), (orientation: landscape) {
    width: min(19rem, 45svh);
    margin-block: -2.5rem;
  }
  @media (min-width: 60rem) and (min-height: 35rem) {
    width: 21rem;
  }
`;

const Waiting = styled(Dots)`
  justify-content: center;
  margin-top: 1.4rem;
  @media (min-width: 48rem), (orientation: landscape) {
    justify-content: start;
  }
`;

const Hint = styled.div`
  padding: 0.8rem 1rem;
  border-top: var(--edge);
  background: #fffdf6;
  font-size: 1.1rem;
  font-weight: 600;
  line-height: 1.3;
  text-align: center;
  text-wrap: balance;
  animation: ${appear} 0.3s ease-out;
  @media (min-width: 60rem) and (min-height: 35rem) {
    font-size: 1.4rem;
  }
`;

/** Added to the patience below. Most connections are back before this. */
const HINT_MS = 12_000;

function Disconnected({ title, comfort }: { title?: string; comfort: string }) {
  const late = useLate(HINT_MS);
  return (
    <Lost role="status">
      {title && <Game>{title}</Game>}
      <Card>
        <div>
          <Unplugged $scene="offline" />
          <div>
            <h1>{text.disconnected}</h1>
            <p>
              {comfort}
              <br />
              {text.reconnecting}
            </p>
            <Waiting aria-hidden="true">
              <i />
              <i />
              <i />
            </Waiting>
          </div>
        </div>
        {late && <Hint>{text.checkNetwork}</Hint>}
      </Card>
    </Lost>
  );
}

/** Hangs from the edge, so that it covers little and moves nothing. */
const OfflineTab = styled.div`
  position: fixed;
  top: 0;
  left: 50%;
  z-index: 5;
  display: flex;
  align-items: center;
  gap: 0.45rem;
  transform: translateX(-50%);
  padding: 0.1rem 0.9rem 0.2rem;
  border-radius: 0 0 0.9rem 0.9rem;
  background: var(--ink);
  color: #fffdf6;
  font-size: 0.88rem;
  font-weight: 700;
  white-space: nowrap;
  pointer-events: none;
  svg {
    width: 1.3em;
    fill: none;
    stroke: var(--lemon);
    stroke-width: 3;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  /* The round is shown in the middle, so a wide screen has it by the home icon. */
  @media (min-width: 48rem) {
    left: calc(4vw + max(44px, 2.8rem) + 0.6rem);
    transform: none;
    padding: 0.3rem 1.2rem 0.4rem;
    font-size: 1.15rem;
  }
  @media (min-width: 75rem) {
    left: calc(2vw + max(44px, 2.8rem) + 0.6rem);
  }
  /* A phone on its side has the round there, and room only at the bottom. */
  @media (orientation: landscape) and (max-height: 34rem) {
    top: auto;
    bottom: 0;
    left: 50%;
    transform: translateX(-50%);
    padding: 0.1rem 0.9rem;
    border-radius: 0.9rem 0.9rem 0 0;
    font-size: 0.88rem;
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
  /** Names the game on a phone, where nothing else on screen does. */
  title?: string;
  /** What is still there once the connection returns. */
  comfort: string;
  children: ReactNode;
};

/** Covers a room only when its connection stays away between turns. */
export function RoomConnection({
  online,
  playing,
  title,
  comfort,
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
      {lost && <Disconnected title={title} comfort={comfort} />}
      {!lost && !online && (
        <OfflineTab role="status">
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M3 9Q12 1.5 21 9M7 13.5Q12 9 17 13.5M12 18v.2M4 3l16 18" />
          </svg>
          {text.offline}
        </OfflineTab>
      )}
      {/* Hidden rather than removed, so that unsent text survives. */}
      <div hidden={lost}>{children}</div>
    </>
  );
}
