import { defineConfig, devices } from "@playwright/test";
import { E2E_PORT, E2E_RUNTIME_ENV, FAKE_AUTH_URL, TEST_DB_PORT } from "./e2e/support/config";

const baseURL = `http://localhost:${E2E_PORT}`;

// Tests run against the production build (the same standalone server Render runs), built by
// `npm run test:e2e` with the fake Supabase Auth baked in (scripts/build-e2e.ts).
// Logins and data never touch the real Supabase project: see e2e/support/.
export default defineConfig({
  testDir: "./e2e",
  testIgnore: ["support/**"],
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  // The test database is one in-memory Postgres serving every worker in turn, so a sign-in
  // can take several seconds while other tests run. Give each check room for that.
  expect: { timeout: 15_000 },
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    {
      // A cheap Android phone opening a WhatsApp link.
      name: "phone",
      use: {
        ...devices["Pixel 5"],
        viewport: { width: 360, height: 740 },
      },
    },
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: [
    {
      command: "npx tsx e2e/support/test-db.mts",
      port: TEST_DB_PORT,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: "npx tsx e2e/support/fake-auth.ts",
      url: `${FAKE_AUTH_URL}/health`,
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command: "node .next/standalone/server.js",
      url: `${baseURL}/api/health`,
      env: { ...E2E_RUNTIME_ENV, PORT: String(E2E_PORT), HOSTNAME: "127.0.0.1" },
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
  ],
});
