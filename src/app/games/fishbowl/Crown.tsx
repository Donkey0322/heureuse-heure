import styled, { keyframes } from "styled-components";

import { Stamp } from "@/app/components/Stamp.tsx";

const drop = keyframes`
  0% { opacity: 0; transform: translateY(-2rem) rotate(-28deg); }
  70% { transform: translateY(.25rem) rotate(-6deg); }
`;

const CrownShape = styled(Stamp)`
  position: absolute;
  top: -0.95rem;
  left: 0.65rem;
  width: min(20%, 3.5rem);
  /* Without the empty room above and below. */
  aspect-ratio: 60 / 42;
  background-position: 0 88.5%;
  transform: rotate(-14deg);
  animation: ${drop} 0.5s 0.45s backwards;
`;

/** Falls onto the upper edge of a winner's card. */
export const Crown = ({ className }: { className?: string }) => (
  <CrownShape $picture="crown" className={className} />
);
