import { defineConfig, devices } from "@playwright/test";
import { E2E_PORT, E2E_RUNTIME_ENV, FAKE_AUTH_URL, TEST_DB_PORT } from "./e2e/support/config";

const baseURL = `http://localhost:${E2E_PORT}`;

const PHONE = { ...devices["Pixel 5"], viewport: { width: 360, height: 740 } };
const DESKTOP = { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } };
/** Specs that change public data other specs count (or switch emergency mode on). */
const WRITES = [
  "**/content-admin.spec.ts",
  "**/reports.spec.ts",
  "**/emergency-admin.spec.ts",
  "**/promises-admin.spec.ts",
  "**/events-submit.spec.ts",
  "**/get-involved.spec.ts",
  // Not public data, but sign-ups share one rate limit, so they run one file at a time.
  "**/news-signup.spec.ts",
];
/** Page weight and timings on slow 3G (Prompt 5.2): run alone, last. */
const PERF = ["**/performance.spec.ts"];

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
      testIgnore: [...WRITES, ...PERF],
      use: PHONE,
    },
    {
      name: "desktop",
      testIgnore: [...WRITES, ...PERF],
      use: DESKTOP,
    },
    // Specs that add public content (new projects, published posts) run once the others are
    // done, so the counts and "latest" items those check never change under them. One test
    // at a time: they sign several people in and out, and under heavy parallel load the fake
    // Auth server's slow answers read as "signed out" in proxy.ts.
    {
      name: "phone-writes",
      testMatch: WRITES,
      dependencies: ["phone", "desktop"],
      fullyParallel: false,
      // One spec file at a time too: emergency-admin and content-admin both save site settings.
      workers: 1,
      use: PHONE,
    },
    {
      name: "desktop-writes",
      testMatch: WRITES,
      dependencies: ["phone-writes"],
      fullyParallel: false,
      // One spec file at a time too: emergency-admin and content-admin both save site settings.
      workers: 1,
      use: DESKTOP,
    },
    // A mid-range Android phone on slow 3G (the spec throttles the line and the CPU). Last
    // and alone, so its timings aren't shared with other tests. On its own:
    // `npx playwright test --project=perf --no-deps`.
    {
      name: "perf",
      testMatch: PERF,
      dependencies: ["desktop-writes"],
      fullyParallel: false,
      workers: 1,
      use: PHONE,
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
