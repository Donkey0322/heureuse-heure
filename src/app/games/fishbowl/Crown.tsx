import styled, { keyframes } from "styled-components";

const drop = keyframes`
  0% { opacity: 0; transform: translateY(-2rem) rotate(-28deg); }
  70% { transform: translateY(.25rem) rotate(-6deg); }
`;

const CrownShape = styled.svg`
  position: absolute;
  top: -0.95rem;
  left: 0.65rem;
  width: min(20%, 3.5rem);
  transform: rotate(-14deg);
  animation: ${drop} 0.5s 0.45s backwards;
`;

/** Falls onto the upper edge of a winner's card. */
export const Crown = ({ className }: { className?: string }) => (
  <CrownShape className={className} aria-hidden="true" viewBox="0 0 60 42">
    <path
      d="M10 38 4 11 19 21 30 4 41 21 56 11 50 38Z"
      fill="var(--lemon)"
      stroke="currentColor"
      strokeWidth="4"
      strokeLinejoin="round"
    />
  </CrownShape>
);
