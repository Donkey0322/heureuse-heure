import { useEffect, useState } from "react";
import styled, { keyframes } from "styled-components";

import { Picture, TipPicture } from "@/app/games/fishbowl/RulePicture.tsx";
import { text } from "@/app/text.ts";

import { LateHomeButton } from "./LateHomeButton.tsx";

/** A server usually starts within this time. */
const WAKE_MS = 60_000;
/** The hosting reports no progress, so the fish waits here for the answer. */
const ALMOST = 0.9;
/** Long enough to read what one round is about. */
const ROUND_MS = 6000;

const upright = "@media (max-aspect-ratio: 1/1)";

/** Sized by the screen alone, as it covers pages with letters of any size. */
const Tidy = styled.div`
  display: grid;
  justify-items: center;
  font-size: min(1.9vw, 3.45svh);
  line-height: 1.25;
  text-align: center;
  ${upright} {
    font-size: min(4.1vw, 2.2svh);
  }
  * {
    box-sizing: border-box;
  }
  p {
    margin: 0;
    font-weight: 600;
  }
  /* The button comes later, and must not move what is there already. */
  > :last-child {
    min-height: 4.2em;
    padding-top: 1.1em;
  }
  button {
    min-height: 2.5rem;
    padding: 0.35em 1.2em;
    background: #fffdf6;
    font-size: max(1.15em, 1rem);
  }
`;

const Card = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1.12fr) minmax(0, 1fr);
  width: 48em;
  overflow: hidden;
  border: var(--edge);
  border-radius: 1.75em;
  background: #fffdf6;
  box-shadow: 0 0.4em var(--ink);
  ${upright} {
    grid-template-columns: minmax(0, 1fr);
    width: 22em;
  }
`;

const float = keyframes`
  50% { transform: translateY(-3%) rotate(1deg); }
`;

const Work = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: center;
  justify-items: center;
  padding: 1.3em 1.5em 1.6em;
  > img {
    width: 21.5em;
    max-width: 100%;
    height: auto;
    animation: ${float} 3.5s ease-in-out infinite;
    ${upright} {
      width: 17em;
    }
  }
  strong {
    margin-top: 0.15em;
    font-size: 2.6em;
    font-weight: 700;
    line-height: 1.1;
    ${upright} {
      font-size: 2.3em;
    }
  }
  p {
    margin-top: 0.2em;
    font-size: 1.3em;
    ${upright} {
      font-size: 1.15em;
    }
  }
`;

const Water = styled.div`
  width: 20.6em;
  max-width: 100%;
  height: 1.9em;
  margin-top: 1.1em;
  border: var(--edge);
  border-radius: 1em;
  background: #fff;
  > div {
    position: relative;
    height: 100%;
    border-radius: 1em 0 0 1em;
    background: #a9dcff;
  }
  img {
    position: absolute;
    top: 50%;
    right: 0;
    width: 3.7em;
    max-width: none;
    translate: 50% -54%;
  }
`;

const appear = keyframes`from { opacity: 0; } to { opacity: 1; }`;

const Rules = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: center;
  padding: 1em 1.2em;
  border-left: var(--edge);
  background: #f0e2ff;
  ${upright} {
    padding: 1em 0.9em;
    border-top: var(--edge);
    border-left: 0;
  }
  > div:first-child {
    animation: ${appear} 0.4s ease-out;
  }
  p {
    color: #6d4b64;
    font-size: 1.15em;
  }
  strong {
    display: block;
    margin: 0.05em 0 0.35em;
    font-size: 2.1em;
    font-weight: 700;
    line-height: 1.15;
    ${upright} {
      font-size: 1.85em;
    }
  }
  ul {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.75em;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    padding: 0.7em 0.2em 0.6em;
    border: var(--edge);
    border-radius: 1em;
    background: #fffdf6;
    font-weight: 700;
    line-height: 1.1;
  }
  li span {
    display: block;
    font-size: 1.18em;
    ${upright} {
      font-size: 1.08em;
    }
  }
  ${Picture} {
    width: 5.2em;
    margin: -0.2em auto 0;
    ${upright} {
      width: 4.4em;
    }
  }
`;

const Position = styled.div`
  display: flex;
  justify-content: center;
  gap: 0.6em;
  margin-top: 0.9em;
  i {
    width: 0.85em;
    aspect-ratio: 1;
    border: 0.19em solid;
    border-radius: 50%;
    background: #fffdf6;
  }
  i[data-now="true"] {
    background: var(--ink);
  }
`;

/** Shows the rounds in turn, so that the wait is of some use. */
function Meanwhile({ round }: { round: number }) {
  const { name, tips } = text.rounds[round]!;
  return (
    <Rules>
      <div key={round}>
        <p>
          {text.waking.meanwhile} ·{" "}
          {text.play.round(round + 1, text.rounds.length)}
        </p>
        <strong>{name}</strong>
        <ul>
          {tips.map((tip, index) => (
            <li key={tip}>
              <TipPicture round={round} index={index} />
              <span>{tip}</span>
            </li>
          ))}
        </ul>
      </div>
      <Position aria-hidden="true">
        {text.rounds.map((each, index) => (
          <i key={each.name} data-now={index === round} />
        ))}
      </Position>
    </Rules>
  );
}

type Props = {
  /** When the server was asked to start. */
  since: number;
  awake: boolean;
};

/** Shown while the server starts. */
export function TidyingUp({ since, awake }: Props) {
  const [shownAt] = useState(Date.now);
  const [now, setNow] = useState(shownAt);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const passed = Math.min(1, (now - since) / WAKE_MS);
  const way = awake ? 1 : passed * ALMOST;
  const round = Math.floor((now - shownAt) / ROUND_MS) % text.rounds.length;
  return (
    <Tidy>
      <Card>
        <Work>
          <img src="/tidying-up.webp" alt="" width={1200} height={588} />
          <strong role="status">{text.waking.title}</strong>
          <p>{passed < 1 ? text.waking.soon : text.waking.late}</p>
          <Water aria-hidden="true">
            <div
              style={{
                width: `calc(1.3em + (100% - 2.6em) * ${way})`,
                transition: awake ? "width .35s ease-out" : "width 1s linear",
              }}
            >
              <img src="/swimming-fish.webp" alt="" />
            </div>
          </Water>
        </Work>
        <Meanwhile round={round} />
      </Card>
      <div>
        <LateHomeButton />
      </div>
    </Tidy>
  );
}
