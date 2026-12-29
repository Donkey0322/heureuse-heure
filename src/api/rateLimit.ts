import { createHash } from "node:crypto";

import type { SharedCounters } from "./bus.ts";

import { GameError } from "@/modules/games/error.ts";

export type RateLimit = {
  /**
   * Runs `work`, which calls `count` if its outcome is one of those limited.
   * Rejects with RATE_LIMITED instead once there were too many of them.
   */
  attempt<T>(
    address: string,
    work: (count: () => Promise<void>) => Promise<T>
  ): Promise<T>;
};

/** Counts events per key in fixed windows, in this process alone. */
function createCounts(windowMs: number) {
  let windowStart = 0;
  let counts = new Map<string, number>();

  const current = () => {
    const now = Date.now();
    if (now - windowStart >= windowMs) {
      windowStart = now;
      counts = new Map();
    }
    return counts;
  };
  const get = (key: string) => current().get(key) ?? 0;
  return {
    get,
    add: (key: string) => void current().set(key, get(key) + 1),
  };
}

/**
 * Tells at once whether one more event stays within the limit, and counts it.
 * It never waits, so events that arrive together cannot slip through together.
 */
export function createAllowance(limit: number, windowMs: number) {
  const counts = createCounts(windowMs);
  return (key: string): boolean => {
    if (counts.get(key) >= limit) return false;
    counts.add(key);
    return true;
  };
}

/**
 * Limits how many attempts per address have a certain outcome, in fixed windows
 * and across replicas when they share counters. Without those, each replica
 * falls back to its own count.
 *
 * Attempts under way might all have that outcome. Only as many run at once as
 * the limit still allows, and the others wait instead of being refused, because
 * guests at an event often share one address.
 */
export function createRateLimit(
  name: string,
  limit: number,
  windowMs: number,
  shared?: SharedCounters
): RateLimit {
  const counts = createCounts(windowMs);
  const running = new Map<string, number>();
  const waiting = new Map<string, (() => void)[]>();
  // Hashed, so that no network address is written to Redis.
  const keyOf = (address: string) =>
    `heureuse:limit:${name}:${createHash("sha256").update(address).digest("base64url")}`;

  function wakeNext(address: string) {
    const queue = waiting.get(address);
    queue?.shift()?.();
    if (queue?.length === 0) waiting.delete(address);
  }

  async function enter(address: string) {
    for (;;) {
      const total = await shared?.get(keyOf(address)).catch(() => 0);
      // Nothing below may wait before the attempt is added to those running.
      const counted = Math.max(counts.get(address), total ?? 0);
      const active = running.get(address) ?? 0;
      if (counted >= limit) {
        wakeNext(address);
        throw new GameError("RATE_LIMITED");
      }
      if (counted + active < limit) {
        running.set(address, active + 1);
        wakeNext(address);
        return;
      }
      await new Promise<void>((resolve) => {
        const queue = waiting.get(address) ?? [];
        queue.push(resolve);
        waiting.set(address, queue);
      });
    }
  }

  function leave(address: string) {
    const left = running.get(address)! - 1;
    if (left > 0) running.set(address, left);
    else running.delete(address);
    wakeNext(address);
  }

  return {
    async attempt(address, work) {
      await enter(address);
      try {
        return await work(async () => {
          counts.add(address);
          await shared
            ?.increment(keyOf(address), windowMs)
            .catch(() => undefined);
        });
      } finally {
        leave(address);
      }
    },
  };
}
