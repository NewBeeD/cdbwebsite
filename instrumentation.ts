import type { Instrumentation } from "next";

/** Runs once when the server starts. */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  // Streamed pages compress against what was already sent: lib/compression-flush.ts.
  const { keepDictionaryOnFlush } = await import("./lib/compression-flush");
  keepDictionaryOnFlush();
}

// Every server error (pages, Route Handlers, Server Actions, proxy) is logged and, when set
// up, emailed to the admin: lib/error-report.ts.
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { reportServerError } = await import("./lib/error-report");
  await reportServerError(
    error,
    { path: request.path, method: request.method },
    { routePath: context.routePath, routeType: context.routeType },
  );
};
