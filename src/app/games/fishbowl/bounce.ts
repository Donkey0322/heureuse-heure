import { keyframes } from "styled-components";

/** Something new has landed on the screen. */
export const bounce = keyframes`
  0% { transform: scale(.65, 1.32) rotate(-9deg); }
  28% { transform: scale(1.18, .83) rotate(5deg); }
  62% { transform: scale(.94, 1.1); }
  100% { transform: scale(1); }
`;

/** The same for a line that nearly fills its card, and would be cut off. */
export const bounceInside = keyframes`
  0% { transform: scale(.65, 1.32) rotate(-4deg); }
  28% { transform: scale(1.04, .86) rotate(1deg); }
  62% { transform: scale(.96, 1.08); }
  100% { transform: scale(1); }
`;
