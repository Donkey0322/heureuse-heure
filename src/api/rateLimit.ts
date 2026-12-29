import { createHash } from "node:crypto";

import type { SharedCounters } from "./bus.ts";

export type RateLimit = {
  exceeded(address: string): Promise<boolean>;
  record(address: string): Promise<void>;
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
 * Counts events per address in fixed windows, across replicas when they share
 * counters. Without those, each replica falls back to its own count.
 */
export function createRateLimit(
  name: string,
  limit: number,
  windowMs: number,
  shared?: SharedCounters
): RateLimit {
  const counts = createCounts(windowMs);
  // Hashed, so that no network address is written to Redis.
  const keyOf = (address: string) =>
    `heureuse:limit:${name}:${createHash("sha256").update(address).digest("base64url")}`;

  return {
    async exceeded(address) {
      if (counts.get(address) >= limit) return true;
      const total = await shared?.get(keyOf(address)).catch(() => 0);
      return (total ?? 0) >= limit;
    },
    async record(address) {
      counts.add(address);
      await shared?.increment(keyOf(address), windowMs).catch(() => undefined);
    },
  };
}
