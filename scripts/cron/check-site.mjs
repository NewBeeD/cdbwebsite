// Nightly check (.github/workflows/scheduled.yml, "nightly-check"): the health route and the
// emergency page must answer. A failed check is tried once more a minute later, so a brief
// blip doesn't wake anyone; if it still fails, the admin is emailed and the job exits 1
// (the scheduler then marks the run failed and sends its own notice too).
// Each request waits up to 90 seconds: a sleeping free Render instance takes about a minute
// to wake.
//
//   NEXT_PUBLIC_SITE_URL=https://... node scripts/cron/check-site.mjs

import { baseUrl, isMain, notifyAdmin } from "./notify.mjs";

/** The emergency page must stay under this many bytes (EMERGENCY_PAGE_BUDGET). */
export const EMERGENCY_BYTES = 30 * 1024;

/**
 * What each page must look like. `check` returns a problem, or null when all is well.
 * @type {{ path: string, check: (res: { status: number, type: string, body: string }) => string | null }[]}
 */
export const CHECKS = [
  {
    path: "/api/health",
    check({ status, body }) {
      if (status !== 200) return `answered HTTP ${status}`;
      try {
        return JSON.parse(body).status === "ok" ? null : "did not say status ok";
      } catch {
        return "did not answer JSON";
      }
    },
  },
  {
    path: "/emergency",
    check({ status, type, body }) {
      if (status !== 200) return `answered HTTP ${status}`;
      if (!type.startsWith("text/html")) return `answered ${type || "no content type"}, not HTML`;
      if (!/<title>[^<]*<\/title>/i.test(body) || !/Emergency/i.test(body)) {
        return "did not look like the emergency page";
      }
      const bytes = new TextEncoder().encode(body).length;
      if (bytes > EMERGENCY_BYTES) return `is ${bytes} bytes, over the ${EMERGENCY_BYTES} budget`;
      return null;
    },
  },
];

/**
 * Run every check once. Returns the problems found ("/emergency: answered HTTP 502").
 * @param {string} base
 * @param {typeof fetch} fetcher
 */
export async function runChecks(base, fetcher = fetch) {
  const problems = [];
  for (const { path, check } of CHECKS) {
    try {
      const res = await fetcher(`${base}${path}`, {
        headers: { "User-Agent": "site-nightly-check" },
        redirect: "follow",
        signal: AbortSignal.timeout(90_000),
      });
      const problem = check({
        status: res.status,
        type: res.headers.get("content-type") ?? "",
        body: await res.text(),
      });
      if (problem) problems.push(`${path}: ${problem}`);
    } catch (error) {
      problems.push(`${path}: no answer (${error instanceof Error ? error.message : error})`);
    }
  }
  return problems;
}

async function main() {
  const base = baseUrl();
  if (!base) {
    console.error("NEXT_PUBLIC_SITE_URL is not set to the site's address.");
    process.exit(1);
  }
  let problems = await runChecks(base);
  if (problems.length) {
    console.log(`First try found: ${problems.join("; ")}. Trying again in a minute.`);
    await new Promise((r) => setTimeout(r, 60_000));
    problems = await runChecks(base);
  }
  if (!problems.length) {
    console.log(`All good: ${CHECKS.map((c) => c.path).join(", ")} answered on ${base}.`);
    return;
  }
  await notifyAdmin({
    subject: "Website check failed",
    text: [
      `The nightly check of ${base} found a problem, twice, a minute apart:`,
      "",
      ...problems.map((p) => `- ${p}`),
      "",
      'What to do: docs/RUNBOOK.md, "The site is down". Render dashboard > danphil-site > Logs.',
    ].join("\n"),
  }).catch((error) => console.error("Could not email the admin:", error));
  process.exit(1);
}

if (isMain(import.meta.url)) await main();
