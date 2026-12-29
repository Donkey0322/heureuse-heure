import { defineConfig, devices } from "@playwright/test";

const API_PORT = 3101;
export const CONTROL_PORT = 3102;
const WEB_PORT = 5199;
const chrome = { ...devices["Desktop Chrome"], channel: "chrome" };

// Uses the installed Chrome. Needs the database and Redis from `pnpm db:up`.
export default defineConfig({
  testDir: "tests/e2e",
  timeout: process.env.CI ? 90_000 : 30_000,
  fullyParallel: true,
  workers: process.env.CI ? 1 : 3,
  use: {
    // On plain localhost, a warning covers the QR code.
    baseURL: `http://play.localhost:${WEB_PORT}`,
    channel: "chrome",
    locale: "en-US",
    // Without pictures: filming pages that never stand still, on several phones
    // at once, takes longer than the tests themselves.
    trace: { mode: "retain-on-failure", screenshots: false },
    screenshot: "only-on-failure",
    // Everything is local, so waiting longer only delays a failure.
    actionTimeout: 8_000,
  },
  projects: [
    { name: "chrome", testIgnore: /failover/, use: chrome },
    // Kills servers, so it waits until the other tests are done.
    {
      name: "failover",
      testMatch: /failover/,
      use: chrome,
      dependencies: ["chrome"],
    },
  ],
  webServer: [
    {
      command: "node --import tsx tests/e2e/server.ts",
      url: `http://localhost:${API_PORT}/api/health`,
      env: {
        PORT: String(API_PORT),
        CONTROL_PORT: String(CONTROL_PORT),
        // All tests share one address, and together open more than usual.
        ROOMS_PER_MINUTE: "1000",
      },
      gracefulShutdown: { signal: "SIGTERM", timeout: 3000 },
    },
    {
      // The production build with its headers, in a folder of its own.
      command: `pnpm exec vite build --outDir node_modules/.e2e && pnpm exec vite preview --outDir node_modules/.e2e --port ${WEB_PORT} --strictPort`,
      url: `http://localhost:${WEB_PORT}`,
      env: { API_TARGET: `http://127.0.0.1:${API_PORT}` },
    },
  ],
});
