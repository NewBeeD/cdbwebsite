// Builds the app for the e2e tests, pointing it at the fake Supabase Auth instead of the
// real project (NEXT_PUBLIC_* values are baked in at build time). Values set here win over
// .env. After `npm run test:e2e`, run `npm run build` again before `npm start`.
import { spawnSync } from "node:child_process";
import { E2E_BUILD_ENV } from "../e2e/support/config";

const result = spawnSync("npm run build", {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, ...E2E_BUILD_ENV },
});
process.exit(result.status ?? 1);
