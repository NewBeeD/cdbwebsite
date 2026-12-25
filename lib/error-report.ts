/**
 * Error monitoring without a third-party SDK (none would fit the 200 KB page budget, and
 * this one adds nothing to pages): instrumentation.ts hands every server error here.
 *
 * - Always: one JSON line on stderr, tagged "server_error", which Render keeps in Logs
 *   (and sends to a log stream if one is set up).
 * - When email is on (lib/email.ts): an email to ADMIN_NOTIFY_EMAIL.
 * - When ERROR_ALERT_WEBHOOK_URL is set (https): a POST of {"text": ...}, the shape Slack,
 *   Discord (with /slack) and most chat webhooks accept.
 *
 * Alerts are throttled: the same error at most once an hour, and no more than 10 alerts an
 * hour in all, so a broken page can't flood the inbox. Reports never carry request headers,
 * cookies, bodies or the query string: only the method, path and route.
 */

import { emailConfig, resendSender, type EmailSender } from "./email";

export type RequestInfo = { path: string; method: string };
export type ErrorContext = { routePath?: string; routeType?: string };

export type ErrorReport = {
  message: string;
  digest: string | null;
  method: string;
  path: string;
  route: string | null;
  routeType: string | null;
  commit: string | null;
  time: string;
};

/** Next.js control-flow "errors" (redirect, notFound, bail-outs): not real failures. */
const CONTROL_FLOW =
  /^(NEXT_REDIRECT|NEXT_NOT_FOUND|NEXT_HTTP_ERROR_FALLBACK|DYNAMIC_SERVER_USAGE|BAILOUT_TO_CLIENT_SIDE_RENDERING)/;

export function buildErrorReport(
  error: unknown,
  request: RequestInfo,
  context: ErrorContext,
  now: Date = new Date(),
  env: Record<string, string | undefined> = process.env,
): ErrorReport | null {
  const digest =
    typeof error === "object" && error !== null && "digest" in error
      ? String((error as { digest: unknown }).digest)
      : null;
  if (digest && CONTROL_FLOW.test(digest)) return null;
  const raw = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  return {
    message: raw.replace(/\s+/g, " ").trim().slice(0, 300),
    digest,
    method: request.method,
    // Never the query string: it can carry names, phone numbers or tokens.
    path: request.path.split("?")[0].slice(0, 200),
    route: context.routePath ?? null,
    routeType: context.routeType ?? null,
    commit: env.RENDER_GIT_COMMIT?.slice(0, 7) ?? null,
    time: now.toISOString(),
  };
}

export function reportText(r: ErrorReport): string {
  return [
    `A server error happened on the website.`,
    "",
    `When:    ${r.time}`,
    `Where:   ${r.method} ${r.path}${r.route ? ` (route ${r.route}, ${r.routeType})` : ""}`,
    `Error:   ${r.message}`,
    `Digest:  ${r.digest ?? "none"} (search for it in Render > Logs)`,
    `Version: ${r.commit ?? "unknown"}`,
    "",
    'Same error: at most one alert an hour. docs/RUNBOOK.md, "Errors and alerts".',
  ].join("\n");
}

/** Throttle: once an hour per error, 10 alerts an hour in all (per server process). */
export function createAlertThrottle(perKeyMs = 60 * 60_000, maxPerHour = 10) {
  const lastByKey = new Map<string, number>();
  let windowStart = Number.NEGATIVE_INFINITY;
  let sentInWindow = 0;
  return (key: string, now: number = Date.now()): boolean => {
    if (now - windowStart >= 60 * 60_000) {
      windowStart = now;
      sentInWindow = 0;
    }
    const last = lastByKey.get(key);
    if (last !== undefined && now - last < perKeyMs) return false;
    if (sentInWindow >= maxPerHour) return false;
    lastByKey.set(key, now);
    sentInWindow++;
    if (lastByKey.size > 500) lastByKey.delete(lastByKey.keys().next().value!);
    return true;
  };
}

const allow = createAlertThrottle();

type Deps = {
  env?: Record<string, string | undefined>;
  fetcher?: typeof fetch;
  sender?: EmailSender | null;
  log?: (line: string) => void;
  shouldAlert?: (key: string) => boolean;
};

/** Log the error, then alert by email and/or webhook (throttled). Never throws. */
export async function reportServerError(
  error: unknown,
  request: RequestInfo,
  context: ErrorContext,
  deps: Deps = {},
): Promise<void> {
  const env = deps.env ?? process.env;
  const fetcher = deps.fetcher ?? fetch;
  const log = deps.log ?? ((line) => console.error(line));
  const report = buildErrorReport(error, request, context, new Date(), env);
  if (!report) return;
  log(JSON.stringify({ tag: "server_error", ...report }));

  const key = `${report.digest ?? report.message}|${report.route ?? report.path}`;
  if (!(deps.shouldAlert ?? allow)(key)) return;
  const text = reportText(report);
  const jobs: Promise<unknown>[] = [];

  const email = emailConfig(env);
  if (email.enabled) {
    const sender = deps.sender ?? resendSender(email.apiKey, fetcher);
    jobs.push(
      sender.send(
        { to: email.adminTo, subject: `Website error: ${report.path}`, text },
        email.from,
      ),
    );
  }
  const hook = env.ERROR_ALERT_WEBHOOK_URL?.trim();
  if (hook?.startsWith("https://")) {
    jobs.push(
      fetcher(hook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
        signal: AbortSignal.timeout(10_000),
      }),
    );
  }
  for (const result of await Promise.allSettled(jobs)) {
    if (result.status === "rejected") log(`Error alert could not be sent: ${result.reason}`);
  }
}
