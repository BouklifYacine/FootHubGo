import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests (`bun run test:e2e`) against an app that is ALREADY running (no webServer here):
 * `bun run dev` locally, or E2E_BASE_URL for another instance. Seed the demo data first (`bun run db:seed`).
 * Files are `e2e/*.e2e.ts`: `bun test` would pick up `*.spec.ts` / `*.test.ts` and run them as unit tests.
 */
export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.e2e.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
