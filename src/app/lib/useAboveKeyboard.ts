import { useEffect, useLayoutEffect, useRef, useState } from "react";

const GAP = 16;

/**
 * Keeps a whole form in view while someone types in it. A phone's keyboard
 * covers the page without making it smaller, and the browser only brings the
 * field itself into view, not the button below it.
 *
 * Give the page `room` pixels more at the bottom, or it cannot scroll that far.
 * It checks again when `changed` changes, for messages that move the form.
 */
export function useAboveKeyboard(changed: unknown) {
  const form = useRef<HTMLFormElement>(null);
  const [{ room, height }, setView] = useState({ room: 0, height: 0 });

  useEffect(() => {
    const visible = window.visualViewport;
    if (!visible) return;
    const update = () => {
      // Zooming in makes the visible part smaller as well.
      if (visible.scale > 1.01) return;
      const typing = form.current?.contains(document.activeElement);
      const covered = document.documentElement.clientHeight - visible.height;
      setView({
        room: typing ? Math.max(0, Math.round(covered)) : 0,
        height: visible.height,
      });
    };
    visible.addEventListener("resize", update);
    return () => visible.removeEventListener("resize", update);
  }, []);

  useLayoutEffect(() => {
    const visible = window.visualViewport;
    const field = document.activeElement;
    if (!height || !visible || !field || !form.current?.contains(field)) return;
    const { bottom } = form.current.getBoundingClientRect();
    const hidden = bottom + GAP - visible.offsetTop - visible.height;
    // On a very low screen, the field matters more than the button.
    const spare = field.getBoundingClientRect().top - GAP - visible.offsetTop;
    const distance = Math.min(hidden, spare);
    if (distance > 0) window.scrollBy({ top: distance });
  }, [room, height, changed]);

  return { form, room };
}
