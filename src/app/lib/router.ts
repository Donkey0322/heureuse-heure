import { useSyncExternalStore } from "react";
import { behindCurtain } from "./curtain.ts";

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/** Goes to another page behind the curtain. */
export function navigate(path: string) {
  void behindCurtain(() => undefined).then(() => {
    // Pressing Enter twice asks for the same page twice.
    if (path === window.location.pathname) return;
    window.history.pushState(null, "", path);
    window.scrollTo(0, 0);
    notify();
  });
}

/** Changes the address at once and keeps the old one out of the history. */
export function redirect(path: string) {
  window.history.replaceState(null, "", path);
  notify();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("popstate", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("popstate", listener);
  };
}

export const usePath = () =>
  useSyncExternalStore(
    subscribe,
    () => window.location.pathname,
    () => "/"
  );
