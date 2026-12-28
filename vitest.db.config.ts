import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// These tests need the database and Redis from `pnpm db:up`.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["tests/{api,cluster}/**/*.test.ts"],
    testTimeout: 60_000,
    // Docker's port forwarding is the bottleneck, so more workers are slower.
    maxWorkers: 2,
  },
});
