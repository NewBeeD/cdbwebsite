import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: "node",
    // Tests that build an in-memory Postgres (test/pglite.ts) apply every migration in
    // beforeAll, which takes well over 10s when several run in parallel on a slow machine.
    hookTimeout: 60_000,
    include: ["**/*.test.ts", "**/*.test.tsx"],
    exclude: ["node_modules/**", ".next/**", "e2e/**", "lib/generated/**"],
    // "server-only" throws outside a React Server environment; stub it in unit tests.
    alias: {
      "server-only": fileURLToPath(new URL("./test/server-only-stub.ts", import.meta.url)),
    },
  },
});
