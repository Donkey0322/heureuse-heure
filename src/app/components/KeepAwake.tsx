import { useEffect } from "react";

/**
 * Keeps the screen on while mounted. Many phones lock after 30 seconds without
 * a touch, which is less than one turn. Browsers without support ignore this.
 */
export function KeepAwake() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let unmounted = false;

    const request = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        lock = await navigator.wakeLock?.request("screen");
        if (unmounted) await lock?.release();
      } catch {
        // Refused, for example because the battery is low.
      }
    };
    // The browser gives the lock up whenever the page is hidden.
    const onVisible = () => void request();
    document.addEventListener("visibilitychange", onVisible);
    void request();

    return () => {
      unmounted = true;
      document.removeEventListener("visibilitychange", onVisible);
      void lock?.release();
    };
  }, []);
  return null;
}
