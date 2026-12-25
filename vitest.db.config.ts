import { defineConfig } from "vitest/config";

// These tests need the database from `pnpm db:up`.
export default defineConfig({
  test: {
    include: ["tests/api/**/*.test.ts"],
    testTimeout: 60_000,
    // Docker's port forwarding is the bottleneck, so more workers are slower.
    maxWorkers: 2,
  },
});
