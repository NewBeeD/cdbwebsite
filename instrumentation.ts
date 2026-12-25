import type { Instrumentation } from "next";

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
