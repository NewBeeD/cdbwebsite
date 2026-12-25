import { describe, expect, it, vi } from "vitest";
import { buildErrorReport, createAlertThrottle, reportServerError } from "./error-report";

const req = { path: "/projects/road?phone=7671234567", method: "GET" };
const ctx = { routePath: "/(site)/projects/[slug]", routeType: "render" };
const when = new Date("2026-12-24T12:00:00Z");

describe("buildErrorReport", () => {
  it("keeps the path without its query string, and never headers", () => {
    const r = buildErrorReport(new Error("boom"), req, ctx, when, {
      RENDER_GIT_COMMIT: "abcdef123",
    });
    expect(r).toEqual({
      message: "Error: boom",
      digest: null,
      method: "GET",
      path: "/projects/road",
      route: "/(site)/projects/[slug]",
      routeType: "render",
      commit: "abcdef1",
      time: "2026-12-24T12:00:00.000Z",
    });
  });

  it("skips Next.js redirects and not-found", () => {
    expect(buildErrorReport({ digest: "NEXT_REDIRECT;replace;/x;307;" }, req, ctx)).toBeNull();
    expect(buildErrorReport({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" }, req, ctx)).toBeNull();
    expect(buildErrorReport({ digest: "123456" }, req, ctx)?.digest).toBe("123456");
  });

  it("shortens long messages", () => {
    const r = buildErrorReport(new Error("x".repeat(1000)), req, ctx);
    expect(r!.message.length).toBe(300);
  });
});

describe("createAlertThrottle", () => {
  it("allows one alert per error an hour, and 10 an hour in all", () => {
    const allow = createAlertThrottle();
    const t = 1_000_000;
    expect(allow("a", t)).toBe(true);
    expect(allow("a", t + 1000)).toBe(false);
    expect(allow("a", t + 60 * 60_000)).toBe(true);
    const fresh = createAlertThrottle();
    const results = Array.from({ length: 12 }, (_, i) => fresh(`k${i}`, t + i));
    expect(results.filter(Boolean)).toHaveLength(10);
  });
});

describe("reportServerError", () => {
  it("logs, emails and posts to the webhook when set up", async () => {
    const log = vi.fn();
    const send = vi.fn().mockResolvedValue(undefined);
    const fetcher = vi.fn().mockResolvedValue(new Response("ok"));
    await reportServerError(new Error("db down"), req, ctx, {
      env: {
        EMAIL_PROVIDER: "resend",
        EMAIL_API_KEY: "k",
        EMAIL_FROM: "site@example.org",
        ADMIN_NOTIFY_EMAIL: "admin@example.org",
        ERROR_ALERT_WEBHOOK_URL: "https://hooks.example.org/x",
      },
      fetcher,
      sender: { name: "test", send },
      log,
      shouldAlert: () => true,
    });
    expect(JSON.parse(log.mock.calls[0][0])).toMatchObject({
      tag: "server_error",
      path: "/projects/road",
    });
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "admin@example.org",
        subject: "Website error: /projects/road",
      }),
      "site@example.org",
    );
    expect(fetcher).toHaveBeenCalledWith("https://hooks.example.org/x", expect.anything());
    expect(String(send.mock.calls[0][0].text)).not.toContain("7671234567");
  });

  it("only logs when alerts are off or throttled, and never throws", async () => {
    const log = vi.fn();
    const fetcher = vi.fn().mockRejectedValue(new Error("offline"));
    await reportServerError("plain", req, ctx, {
      env: { ERROR_ALERT_WEBHOOK_URL: "https://hooks.example.org/x" },
      fetcher,
      log,
      shouldAlert: () => true,
    });
    expect(log).toHaveBeenCalledWith(expect.stringContaining("could not be sent"));
    fetcher.mockClear();
    await reportServerError("plain", req, ctx, { env: {}, fetcher, log, shouldAlert: () => false });
    expect(fetcher).not.toHaveBeenCalled();
  });
});
