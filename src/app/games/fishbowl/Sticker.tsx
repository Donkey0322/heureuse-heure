import styled from "styled-components";

import type { ReactNode } from "react";

import { bounce } from "./bounce.ts";

const Star = styled.div`
  position: absolute;
  z-index: 1;
  display: grid;
  place-content: center;
  width: 5.4rem;
  aspect-ratio: 1;
  rotate: 8deg;
  font-weight: 700;
  line-height: 0.95;
  text-align: center;
  animation: ${bounce} 0.4s ease-out;
  svg {
    position: absolute;
    inset: 0;
    z-index: -1;
  }
`;

const burst = Array.from({ length: 36 }, (_, index) => {
  const angle = (index * Math.PI) / 18;
  const reach = index % 2 ? 50 : 60;
  return `${reach * Math.cos(angle)},${reach * Math.sin(angle)}`;
}).join(" ");

type StickerProps = { className?: string; children: ReactNode };

/** A star over a corner. Give it a new key whenever it should jump. */
export const Sticker = ({ className, children }: StickerProps) => (
  <Star className={className}>
    <svg aria-hidden="true" viewBox="-64 -64 128 128">
      <polygon
        points={burst}
        fill="var(--lemon)"
        stroke="currentColor"
        strokeWidth={5}
        strokeLinejoin="round"
      />
    </svg>
    {children}
  </Star>
);
