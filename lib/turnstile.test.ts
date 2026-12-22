import { describe, expect, it, vi } from "vitest";
import { turnstileConfig, verifyTurnstile } from "./turnstile";

describe("turnstileConfig", () => {
  it("is on only with both keys", () => {
    expect(turnstileConfig({})).toEqual({ enabled: false });
    expect(turnstileConfig({ NEXT_PUBLIC_TURNSTILE_SITE_KEY: "site" })).toEqual({ enabled: false });
    expect(
      turnstileConfig({ NEXT_PUBLIC_TURNSTILE_SITE_KEY: "site", TURNSTILE_SECRET_KEY: "secret" }),
    ).toEqual({ enabled: true, siteKey: "site", secret: "secret" });
  });
});

describe("verifyTurnstile", () => {
  const answer = (body: unknown, status = 200) =>
    vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

  it("passes only when Cloudflare says success", async () => {
    expect(await verifyTurnstile("s", "token", "203.0.113.9", answer({ success: true }))).toBe(
      true,
    );
    expect(await verifyTurnstile("s", "token", null, answer({ success: false }))).toBe(false);
    expect(await verifyTurnstile("s", "token", null, answer({ success: true }, 500))).toBe(false);
  });

  it("fails closed on a missing token or a network problem", async () => {
    expect(await verifyTurnstile("s", "", null, answer({ success: true }))).toBe(false);
    expect(await verifyTurnstile("s", null, null, answer({ success: true }))).toBe(false);
    const broken = vi.fn(async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch;
    expect(await verifyTurnstile("s", "token", null, broken)).toBe(false);
  });
});
