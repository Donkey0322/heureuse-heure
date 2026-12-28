import { readAsleepSince, watchAsleep } from "./server.ts";

/** How long the curtain moves, each way. */
export const SWEEP_MS = 400;
/** Long enough to be seen as a picture, however fast the next page is ready. */
const REST_MS = 450;
/** Lets a page that has just changed say that it is still loading. */
const SETTLE_MS = 50;

type Curtain = "open" | "closing" | "closed" | "opening";

let curtain: Curtain = "open";
let holds = 0;
let closedAt = 0;
let closing = Promise.resolve();
let timer: ReturnType<typeof setTimeout> | undefined;
/** Ways to give up the work that is still running behind the curtain. */
const pending = new Set<(reason: Error) => void>();
const listeners = new Set<() => void>();

export const readCurtain = () => curtain;
/** True while work runs behind the curtain, even if it does not move. */
export const readWaiting = () => pending.size > 0;

export function watchCurtain(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

const notify = () => listeners.forEach((listener) => listener());

function change(next: Curtain) {
  curtain = next;
  notify();
}

function close(): Promise<void> {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return Promise.resolve();
  }
  if (curtain === "open" || curtain === "opening") {
    clearTimeout(timer);
    change("closing");
    closing = new Promise((resolve) => {
      setTimeout(() => {
        closedAt = Date.now();
        change("closed");
        resolve();
        openWhenReady();
      }, SWEEP_MS);
    });
  }
  return closing;
}

function openWhenReady() {
  clearTimeout(timer);
  if (curtain !== "closed" || holds > 0) return;
  const rest = closedAt + REST_MS - Date.now();
  timer = setTimeout(
    () => {
      change("opening");
      timer = setTimeout(() => change("open"), SWEEP_MS);
    },
    Math.max(SETTLE_MS, rest)
  );
}

/** Keeps a closed curtain closed until the returned function is called. */
export function holdCurtain() {
  holds += 1;
  clearTimeout(curtain === "closed" ? timer : undefined);
  return () => {
    holds -= 1;
    openWhenReady();
  };
}

/**
 * Closes the curtain while the work runs. Afterwards the page is covered, so
 * the caller can change it unseen.
 */
export async function behindCurtain<T>(work: () => Promise<T> | T): Promise<T> {
  const release = holdCurtain();
  const covered = close();
  let giveUp: (reason: Error) => void = () => {};
  const left = new Promise<never>((_, reject) => (giveUp = reject));
  pending.add(giveUp);
  notify();
  try {
    return await Promise.race([work(), left]);
  } finally {
    pending.delete(giveUp);
    notify();
    await covered;
    release();
  }
}

/** Closes the curtain only if the work has to wait for a sleeping server. */
export async function behindCurtainIfAsleep<T>(
  work: () => Promise<T>
): Promise<T> {
  const result = work();
  let unwatch = () => {};
  const asleep = new Promise<void>((resolve) => {
    const check = () => {
      if (readAsleepSince() !== null) resolve();
    };
    unwatch = watchAsleep(check);
    check();
  });
  try {
    await Promise.race([result, asleep]);
  } finally {
    unwatch();
  }
  return readAsleepSince() === null ? result : behindCurtain(() => result);
}

/** Someone chose not to wait any longer. */
export class LeftError extends Error {}

/** Fails all work behind the curtain, so that it cannot change the page later. */
export function leaveCurtain() {
  pending.forEach((giveUp) => giveUp(new LeftError("Left while waiting")));
}
