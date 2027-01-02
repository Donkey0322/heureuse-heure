import { css } from "styled-components";

/** Colours, lines and letters, for anything outside a page. */
export const look = css`
  --ink: #401e36;
  --mint: #99f0d2;
  --berry: #ff92b9;
  --lemon: #ffe573;
  --lilac: #e5caff;
  --edge-width: max(3px, 0.13rem);
  --edge: var(--edge-width) solid var(--ink);
  --lift: 0 0.25rem var(--ink);
  color: var(--ink);
  font:
    500 1.12rem/1.4 "Fredoka Variable",
    "Interface TC",
    "Chiron GoRound TC Variable",
    "PingFang TC",
    system-ui,
    sans-serif;
`;
