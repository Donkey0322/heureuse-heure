import { createHash } from "node:crypto";

import type { SharedCounters } from "./bus.ts";

export type RateLimit = {
  exceeded(address: string): Promise<boolean>;
  record(address: string): Promise<void>;
};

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
  // Hashed, so that no network address is written to Redis.
  const keyOf = (address: string) =>
    `heureuse:limit:${name}:${createHash("sha256").update(address).digest("base64url")}`;

  return {
    async exceeded(address) {
      if ((current().get(address) ?? 0) >= limit) return true;
      const total = await shared?.get(keyOf(address)).catch(() => 0);
      return (total ?? 0) >= limit;
    },
    async record(address) {
      current().set(address, (current().get(address) ?? 0) + 1);
      await shared?.increment(keyOf(address), windowMs).catch(() => undefined);
    },
  };
}
