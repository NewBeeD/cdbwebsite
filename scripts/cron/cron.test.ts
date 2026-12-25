import { describe, expect, it, vi } from "vitest";
import { EMERGENCY_BYTES, runChecks } from "./check-site.mjs";
import { baseUrl, cronEmailConfig, notifyAdmin } from "./notify.mjs";
import { dominicaToday, lastMonth, monthName, reminderFor } from "./report-reminder.mjs";

function fakeSite(pages: Record<string, { status?: number; type?: string; body: string }>) {
  return vi.fn(async (url: string) => {
    const page = pages[new URL(url).pathname];
    if (!page) throw new Error("connection refused");
    return new Response(page.body, {
      status: page.status ?? 200,
      headers: { "content-type": page.type ?? "text/html; charset=utf-8" },
    });
  }) as unknown as typeof fetch;
}

const goodEmergency = "<!doctype html><title>Emergency | Site</title><h1>Emergency</h1>";

describe("nightly check", () => {
  it("passes when health says ok and the emergency page is small HTML", async () => {
    const fetcher = fakeSite({
      "/api/health": { type: "application/json", body: '{"status":"ok"}' },
      "/emergency": { body: goodEmergency },
    });
    expect(await runChecks("https://site.example", fetcher)).toEqual([]);
  });

  it("names each problem", async () => {
    const fetcher = fakeSite({
      "/api/health": { status: 502, body: "Bad gateway" },
      "/emergency": { body: goodEmergency + "x".repeat(EMERGENCY_BYTES) },
    });
    const problems = await runChecks("https://site.example", fetcher);
    expect(problems[0]).toBe("/api/health: answered HTTP 502");
    expect(problems[1]).toMatch(/^\/emergency: is \d+ bytes, over the 30720 budget$/);
    expect(await runChecks("https://site.example", fakeSite({}))).toEqual([
      "/api/health: no answer (connection refused)",
      "/emergency: no answer (connection refused)",
    ]);
  });
});

describe("cron email", () => {
  const env = {
    EMAIL_PROVIDER: "resend",
    EMAIL_API_KEY: "k",
    EMAIL_FROM: "site@example.org",
    ADMIN_NOTIFY_EMAIL: "admin@example.org",
  };

  it("is off unless all four settings are there", () => {
    expect(cronEmailConfig({})).toBeNull();
    expect(cronEmailConfig({ ...env, EMAIL_FROM: "" })).toBeNull();
    expect(cronEmailConfig(env)).toEqual({
      apiKey: "k",
      from: "site@example.org",
      to: "admin@example.org",
    });
  });

  it("sends through Resend, or only logs", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const fetcher = vi.fn().mockResolvedValue(new Response("{}"));
    expect(await notifyAdmin({ subject: "s", text: "t" }, { env, fetcher })).toBe(true);
    expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual({
      from: "site@example.org",
      to: ["admin@example.org"],
      subject: "s",
      text: "t",
    });
    expect(await notifyAdmin({ subject: "s", text: "t" }, { env: {}, fetcher })).toBe(false);
  });

  it("reads the site URL", () => {
    expect(baseUrl({ NEXT_PUBLIC_SITE_URL: "https://site.example/" })).toBe("https://site.example");
    expect(baseUrl({ NEXT_PUBLIC_SITE_URL: "not a url" })).toBeNull();
    expect(baseUrl({})).toBeNull();
  });
});

describe("report reminder", () => {
  it("works out last month in Dominica time", () => {
    // 02:00 UTC on 1 Jan is still 31 Dec in Dominica.
    expect(dominicaToday(new Date("2027-01-01T02:00:00Z"))).toBe("2026-12-31");
    expect(lastMonth("2027-01-03")).toBe("2026-12-01");
    expect(lastMonth("2026-12-10")).toBe("2026-11-01");
    expect(monthName("2026-11-01")).toBe("November 2026");
  });

  it("always reminds on the 3rd, saying what is out", () => {
    const none = reminderFor({
      today: "2026-12-03",
      published: [],
      adminUrl: "https://s/admin/reports",
    });
    expect(none?.subject).toBe("Reminder: publish the monthly report for November 2026");
    expect(none?.text).toContain("Nothing has been published for November 2026 yet.");
    expect(none?.text).toContain("https://s/admin/reports");
    const some = reminderFor({ today: "2026-12-03", published: ["campaign"], adminUrl: "x" });
    expect(some?.text).toContain("Already published for November 2026: Campaign only.");
  });

  it("on the 10th, only when nothing is out", () => {
    expect(reminderFor({ today: "2026-12-10", published: ["campaign"], adminUrl: "x" })).toBeNull();
    expect(reminderFor({ today: "2026-12-10", published: [], adminUrl: "x" })).not.toBeNull();
  });
});
