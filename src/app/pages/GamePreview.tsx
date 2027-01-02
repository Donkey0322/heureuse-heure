import styled, { keyframes } from "styled-components";

import type { Game } from "@/constants/catalog.ts";
import type { RefObject } from "react";

import { look } from "@/app/components/look.ts";
import { Popup } from "@/app/components/Popup.tsx";
import { Answers, Question } from "@/app/components/Question.tsx";
import { Arrow, Button } from "@/app/components/ui.tsx";
import { HowToPlay } from "@/app/games/fishbowl/HowToPlay.tsx";
import { navigate } from "@/app/lib/router.ts";
import { text } from "@/app/text.ts";

const Outside = styled.div`
  ${look}
  &,
  * {
    box-sizing: border-box;
    min-width: 0;
  }
  *:focus-visible {
    outline: 3px solid #743cb5;
    outline-offset: 2px;
  }
`;

const Needs = styled.p`
  color: #76596e;
  &&& {
    font-size: 1rem;
  }
  @media (min-width: 60rem) and (min-height: 35rem) {
    &&& {
      font-size: 1.35rem;
    }
  }
`;

const Open = styled(Button)`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  svg {
    width: 1.1em;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
`;

const appear = keyframes`
  from { opacity: 0; transform: scale(0.5); }
  70% { transform: scale(1.06); }
`;

const Zooming = styled.div`
  display: flex;
  align-items: start;
  justify-content: center;
  gap: clamp(0.4rem, 1.6vw, 1.2rem);
  > div {
    width: min(26vw, 30svh, 13.5rem);
    font-size: clamp(1.1rem, 2.4vw, 2rem);
    line-height: 1.3;
    letter-spacing: 0.06em;
    animation: ${appear} 0.4s ease-out backwards;
  }
  > div:nth-of-type(2) {
    animation-delay: 0.45s;
  }
  > div:nth-of-type(3) {
    animation-delay: 0.9s;
  }
  i {
    display: block;
    aspect-ratio: 1;
    border: var(--edge);
    border-radius: 1.2rem;
    background: url(/covers.webp) no-repeat;
  }
  span {
    color: #dccfd6;
  }
  svg {
    flex: none;
    width: clamp(1.1rem, 2.4vw, 2rem);
    /* Beside the middle of the pictures. */
    margin-top: calc(min(13vw, 15svh, 6.75rem) - clamp(0.55rem, 1.2vw, 1rem));
    fill: none;
    stroke: currentColor;
    stroke-width: 2.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
`;

const Soon = styled.span`
  justify-self: center;
  padding: 0.3rem 1.2rem;
  border-radius: 2rem;
  background: var(--lilac);
  font-size: 1.1rem;
  font-weight: 700;
  @media (min-width: 60rem) and (min-height: 35rem) {
    font-size: 1.45rem;
  }
`;

/** The same palm tree on the cover, from closer to further away. */
const views = [
  { stars: 3, size: "2023%", position: "38.7% 75.4%" },
  { stars: 2, size: "836%", position: "37.8% 77.4%" },
  { stars: 1, size: "394%", position: "35.6% 82.4%" },
];

const PictureQuiz = () => (
  <>
    <Zooming aria-hidden="true">
      {views.flatMap(({ stars, size, position }, index) => [
        index > 0 && <Arrow key={`to-${stars}`} />,
        <div key={stars}>
          <i style={{ backgroundSize: size, backgroundPosition: position }} />
          {"★".repeat(stars)}
          <span>{"★".repeat(views.length - stars)}</span>
        </div>,
      ])}
    </Zooming>
    <p>{text.preview.zoom}</p>
    <Soon>{text.home.comingSoon}</Soon>
  </>
);

const Fishbowl = () => (
  <>
    <HowToPlay />
    <Needs>{text.preview.needs}</Needs>
    <Answers>
      <Open onClick={() => navigate("/new/fishbowl")}>
        {text.home.open}
        <Arrow />
      </Open>
    </Answers>
  </>
);

type Props = { game: Game; handle: RefObject<HTMLDialogElement> };

/** What a game is about, before anyone opens a room for it. */
export const GamePreview = ({ game, handle }: Props) => (
  <Outside>
    <Popup
      handle={handle}
      title={text.games[game.id].title}
      width={game.id === "fishbowl" ? 64 : 54}
    >
      <Question>
        {game.id === "fishbowl" ? <Fishbowl /> : <PictureQuiz />}
      </Question>
    </Popup>
  </Outside>
);
