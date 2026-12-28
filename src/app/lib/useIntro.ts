import { useCallback, useRef } from "react";

import type { PointerEvent } from "react";

/** Moves one element into place, a little past it at the peak. */
export type Show = (
  target: Element | null,
  delay: number,
  duration: number,
  from: string,
  peak: string
) => void;

/** Must stay the same function between renders. */
type Play = (root: HTMLElement, show: Show) => void;

// Shorten an intro on return visits until the page reloads.
const seen = new Set<Play>();

function start(root: HTMLElement, play: Play) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return [];
  const fast = seen.has(play);
  seen.add(play);
  const animations: Animation[] = [];
  play(root, (target, delay, duration, from, peak) => {
    if (!target) return;
    animations.push(
      target.animate(
        [
          { opacity: 0, transform: from },
          { opacity: 1, transform: peak, offset: 0.72 },
          { opacity: 1, transform: "none" },
        ],
        {
          duration: fast ? 360 : duration,
          delay: fast ? 0 : delay,
          easing: "cubic-bezier(.22,.72,.38,1)",
          fill: "backwards",
        }
      )
    );
  });
  return animations;
}

/** Lets the parts of a page jump into place. Spread the result on its root. */
export function useIntro(play: Play) {
  const animations = useRef<Animation[]>([]);
  const ref = useCallback(
    (element: HTMLElement | null) => {
      if (element) animations.current = start(element, play);
    },
    [play]
  );
  return {
    ref,
    onPointerDownCapture: (event: PointerEvent) => {
      // Keep the click on the same button as the cards settle into place.
      if (
        event.target instanceof Element &&
        animations.current.some((a) => a.playState === "running")
      ) {
        event.target.closest("button")?.setPointerCapture(event.pointerId);
      }
    },
    /** Someone who starts typing or tabbing needs everything in place. */
    onFocusCapture: () => {
      for (const animation of animations.current) animation.cancel();
      animations.current = [];
    },
  };
}
