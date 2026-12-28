import { keyframes } from "styled-components";

/** Something new has landed on the screen. */
export const bounce = keyframes`
  0% { transform: scale(.65, 1.32) rotate(-9deg); }
  28% { transform: scale(1.18, .83) rotate(5deg); }
  62% { transform: scale(.94, 1.1); }
  100% { transform: scale(1); }
`;
