import { useSyncExternalStore } from "react";

import { behindCurtain } from "./curtain.ts";

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/** Changes the page at once. Only waiting for the server takes a curtain. */
export function navigate(path: string) {
  // Pressing Enter twice asks for the same page twice.
  if (path === window.location.pathname) return;
  window.history.pushState(null, "", path);
  window.scrollTo(0, 0);
  notify();
}

/** Goes to a room, behind the curtain because it has to connect first. */
export function enterRoom(path: string) {
  void behindCurtain(() => undefined).then(() => navigate(path));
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
