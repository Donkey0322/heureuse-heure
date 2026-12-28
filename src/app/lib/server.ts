/** Empty when the API shares this page's origin, as in development. */
export const API_URL: string = (import.meta.env.VITE_API_URL ?? "").replace(
  /\/$/,
  ""
);

/** A server that takes longer than this to answer has to start first. */
const ASLEEP_MS = 3000;
const GIVE_UP_MS = 90_000;
/** Free hosting stops a server after 15 minutes without traffic. */
const STAYS_AWAKE_MS = 14 * 60_000;

let answeredAt = -Infinity;
let waking: Promise<boolean> | undefined;
let asleepSince: number | null = null;
const listeners = new Set<() => void>();

/** When the wait for a sleeping server began, or null while none is starting. */
export const readAsleepSince = () => asleepSince;

export function watchAsleep(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function change(since: number | null) {
  asleepSince = since;
  listeners.forEach((listener) => listener());
}

/** Any answer proves that the server is awake, and keeps it awake. */
export const serverAnswered = () => void (answeredAt = Date.now());

async function wake() {
  const startedAt = Date.now();
  const late = setTimeout(() => change(startedAt), ASLEEP_MS);
  try {
    await fetch(`${API_URL}/api/health`, {
      signal: AbortSignal.timeout(GIVE_UP_MS),
    });
    serverAnswered();
    return true;
  } catch {
    return false;
  } finally {
    waking = undefined;
    clearTimeout(late);
    change(null);
  }
}

/** Starts the server if it may be asleep. Tells whether it is awake now. */
export async function wakeServer() {
  if (Date.now() - answeredAt < STAYS_AWAKE_MS) return true;
  waking ??= wake();
  return waking;
}
