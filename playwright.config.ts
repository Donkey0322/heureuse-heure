import { defineConfig, devices } from "@playwright/test";

const API_PORT = 3101;
const WEB_PORT = 5199;

// Uses the installed Chrome. Needs the database from `pnpm db:up`.
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    channel: "chrome",
    locale: "zh-TW",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chrome", use: { ...devices["Desktop Chrome"], channel: "chrome" } }],
  webServer: [
    {
      command: "node src/api/main.ts",
      url: `http://localhost:${API_PORT}/api/health`,
      env: {
        PORT: String(API_PORT),
        DATABASE_URL:
          process.env.TEST_DATABASE_URL ??
          "postgres://heureuse:heureuse@localhost:54329/heureuse",
      },
    },
    {
      command: `pnpm exec vite --port ${WEB_PORT} --strictPort`,
      url: `http://localhost:${WEB_PORT}`,
      env: { API_TARGET: `http://127.0.0.1:${API_PORT}` },
    },
  ],
});
