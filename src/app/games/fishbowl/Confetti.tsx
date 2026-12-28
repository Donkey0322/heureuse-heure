import styled, { keyframes } from "styled-components";

const fall = keyframes`
  from { transform: translateY(-10vh) rotate(0deg); }
  to { transform: translateY(110vh) rotate(720deg); }
`;

const Falling = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  overflow: hidden;
  i {
    position: absolute;
    width: 0.45rem;
    height: 0.9rem;
    border-radius: 0.15rem;
    background: var(--berry);
    animation: ${fall} 2.1s ease-in both;
  }
  i:nth-child(3n) {
    background: var(--mint);
  }
  i:nth-child(3n + 1) {
    background: var(--lilac);
  }
  i:nth-child(4n) {
    background: var(--lemon);
  }
  @media (prefers-reduced-motion: reduce) {
    display: none;
  }
`;

/** Falls once. The more pieces, the longer it takes. */
export const Confetti = ({ pieces = 24 }: { pieces?: number }) => (
  <Falling aria-hidden="true">
    {Array.from({ length: pieces }, (_, i) => (
      <i
        key={i}
        style={{
          left: `${i % 2 ? 99 - i * 0.75 : i * 0.75}%`,
          animationDelay: `${(((i * 37) % 113) / 100) * (pieces / 24)}s`,
        }}
      />
    ))}
  </Falling>
);
