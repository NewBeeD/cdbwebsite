// After `next build`, copy public/ and .next/static/ into .next/standalone/ so that
// `node .next/standalone/server.js` (Render's start command) can serve them itself.
import { cpSync, existsSync, rmSync } from "node:fs";

const standalone = ".next/standalone";

if (!existsSync(standalone)) {
  console.error(`${standalone} not found. Is output: "standalone" set in next.config.ts?`);
  process.exit(1);
}

// public/ may not exist in a fresh clone if it has no files yet.
if (existsSync("public")) {
  cpSync("public", `${standalone}/public`, { recursive: true });
}
cpSync(".next/static", `${standalone}/.next/static`, { recursive: true });

// Never ship local env files inside the build: Render provides real values at runtime.
for (const file of [".env", ".env.production"]) {
  rmSync(`${standalone}/${file}`, { force: true });
}

console.log("Copied public/ and .next/static/ into .next/standalone/");
