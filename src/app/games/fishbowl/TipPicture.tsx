import styled from "styled-components";

const Drawing = styled.svg`
  fill: none;
  stroke: currentColor;
  stroke-width: 5;
  stroke-linecap: round;
  stroke-linejoin: round;
`;

const no = (
  <>
    <path d="M14 14 86 86" stroke="#fffdf6" strokeWidth="17" />
    <path d="M14 14 86 86" stroke="#d3265f" strokeWidth="9" />
  </>
);
const bubble = (
  <path
    fill="#fffdf6"
    d="M25 16H75Q90 16 90 31V54Q90 69 75 69H50L30 87V69H25Q10 69 10 54V31Q10 16 25 16Z"
  />
);
const talking = <path d="M29 35H71M29 50H56" />;

const sayAnything = (
  <>
    {bubble}
    {talking}
  </>
);
const notTheName = (
  <>
    <rect fill="#fffdf6" x="9" y="24" width="82" height="54" rx="12" />
    <path d="M36 24V15H64V24M27 60Q27 48 37 48T47 60M59 45H76M59 58H70" />
    <circle cx="37" cy="41" r="5" />
    {no}
  </>
);
const oneWord = (
  <>
    {bubble}
    <path d="M42 33 52 26V58M42 58H62" strokeWidth="7" />
  </>
);
const again = (
  <path d="M18 46Q22 20 50 20 68 20 80 35M82 15V36H61M82 54Q78 80 50 80 32 80 20 65M18 85V64H39" />
);
const noWords = (
  <>
    {sayAnything}
    {no}
  </>
);
const noSounds = (
  <>
    <path fill="#fffdf6" d="M10 37H27L50 17V83L27 63H10Z" />
    <path d="M64 36Q74 50 64 64M77 24Q95 50 77 76" />
    {no}
  </>
);
/** One picture for each tip of each round. */
const pictures = [
  [sayAnything, notTheName],
  [oneWord, again],
  [noWords, noSounds],
];

/** What a tip of a round means, for whoever only glances at it. */
export const TipPicture = ({
  round,
  index,
}: {
  round: number;
  index: number;
}) => (
  <Drawing aria-hidden="true" viewBox="0 0 100 100">
    {pictures[round]![index]}
  </Drawing>
);
