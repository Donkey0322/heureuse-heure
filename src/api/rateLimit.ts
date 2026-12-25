/** Counts events per key in fixed windows. State is local to this process. */
export function createRateLimit(limit: number, windowMs: number) {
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

  return {
    exceeded: (key: string) => (current().get(key) ?? 0) >= limit,
    record: (key: string) => {
      current().set(key, (current().get(key) ?? 0) + 1);
    },
  };
}
