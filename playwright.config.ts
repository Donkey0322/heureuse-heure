import { defineConfig, devices } from "@playwright/test";

const API_PORT = 3101;
const WEB_PORT = 5199;

// Uses the installed Chrome. Needs the database from `pnpm db:up`.
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  fullyParallel: true,
  workers: 3,
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    channel: "chrome",
    locale: "en-US",
    trace: "retain-on-failure",
    // Everything is local, so waiting longer only delays a failure.
    actionTimeout: 8_000,
  },
  projects: [{ name: "chrome", use: { ...devices["Desktop Chrome"], channel: "chrome" } }],
  webServer: [
    {
      command: "node tests/e2e/server.ts",
      url: `http://localhost:${API_PORT}/api/health`,
      env: { PORT: String(API_PORT) },
    },
    {
      command: `pnpm exec vite --port ${WEB_PORT} --strictPort`,
      url: `http://localhost:${WEB_PORT}`,
      env: { API_TARGET: `http://127.0.0.1:${API_PORT}` },
    },
  ],
});
