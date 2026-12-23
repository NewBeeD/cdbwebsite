// Shared settings for the end-to-end tests. The tests never touch the real Supabase project:
// logins and files go to a fake Supabase Auth and Storage (fake-auth.ts) and data to an in-memory Postgres with
// every migration applied (test-db.ts). Both are started by playwright.config.ts.

export const E2E_PORT = Number(process.env.E2E_PORT ?? 3100);
export const FAKE_AUTH_PORT = 54329;
export const TEST_DB_PORT = 55432;

export const FAKE_AUTH_URL = `http://127.0.0.1:${FAKE_AUTH_PORT}`;
export const TEST_DATABASE_URL = `postgresql://postgres:postgres@127.0.0.1:${TEST_DB_PORT}/postgres?sslmode=disable`;

/** Baked into the e2e build (NEXT_PUBLIC_* values are inlined at build time). */
export const E2E_BUILD_ENV = {
  NEXT_PUBLIC_SUPABASE_URL: FAKE_AUTH_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "e2e-publishable-key",
  NEXT_PUBLIC_SITE_URL: `http://localhost:${E2E_PORT}`,
  NEXT_PUBLIC_WHATSAPP_CHANNEL_URL: "https://whatsapp.com/channel/SAMPLE-e2e",
};

/** Given to the e2e server at run time. */
export const E2E_RUNTIME_ENV = {
  ...E2E_BUILD_ENV,
  DATABASE_URL: TEST_DATABASE_URL,
  // One connection: the in-memory database can mix up queries sent on several at once.
  DATABASE_POOL_MAX: "1",
  SUPABASE_SECRET_KEY: "e2e-secret-key",
};

export const E2E_PASSWORD = "sample-password-123";

/** The one code the fake authenticator app accepts. */
export const E2E_TOTP_CODE = "123456";

/** SAMPLE test logins. `staff: false` has a login but no staff record. */
export const E2E_USERS = {
  editor: {
    id: "e2e00000-0000-4000-8000-000000000001",
    email: "editor@e2e.test",
    displayName: "SAMPLE Editor",
    roles: ["editor"],
    staff: true,
    twoFactor: false,
  },
  treasurer: {
    id: "e2e00000-0000-4000-8000-000000000002",
    email: "treasurer@e2e.test",
    displayName: "SAMPLE Treasurer",
    roles: ["treasurer"],
    staff: true,
    twoFactor: false,
  },
  outsider: {
    id: "e2e00000-0000-4000-8000-000000000003",
    email: "outsider@e2e.test",
    displayName: "SAMPLE Outsider",
    roles: [],
    staff: false,
    twoFactor: false,
  },
  /** Money logins with an authenticator app already set up (code: E2E_TOTP_CODE). */
  bookkeeper: {
    id: "e2e00000-0000-4000-8000-000000000004",
    email: "bookkeeper@e2e.test",
    displayName: "SAMPLE Bookkeeper",
    roles: ["treasurer"],
    staff: true,
    twoFactor: true,
  },
  checker: {
    id: "e2e00000-0000-4000-8000-000000000005",
    email: "checker@e2e.test",
    displayName: "SAMPLE Board checker",
    roles: ["board_member"],
    staff: true,
    twoFactor: true,
  },
  /** The admin (two-factor, like every admin). */
  admin: {
    id: "e2e00000-0000-4000-8000-000000000006",
    email: "admin@e2e.test",
    displayName: "SAMPLE Admin",
    roles: ["admin"],
    staff: true,
    twoFactor: true,
  },
  /** A project lead: their own projects' milestones, photos and posts only. */
  lead: {
    id: "e2e00000-0000-4000-8000-000000000007",
    email: "lead@e2e.test",
    displayName: "SAMPLE Project lead",
    roles: ["project_lead"],
    staff: true,
    twoFactor: false,
  },
  /** A volunteer: reads and answers "Check on someone" requests (two-factor). */
  volunteer: {
    id: "e2e00000-0000-4000-8000-000000000008",
    email: "volunteer@e2e.test",
    displayName: "SAMPLE Volunteer",
    roles: ["volunteer"],
    staff: true,
    twoFactor: true,
  },
} as const;

export type E2EUser = (typeof E2E_USERS)[keyof typeof E2E_USERS];
