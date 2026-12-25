import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, originOf, securityHeaders } from "./security-headers";

const prod = {
  NODE_ENV: "production",
  NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co",
  NEXT_PUBLIC_SITE_URL: "https://example.org",
};

describe("originOf", () => {
  it("keeps only http(s) origins", () => {
    expect(originOf("https://abc.supabase.co/rest/v1")).toBe("https://abc.supabase.co");
    expect(originOf("javascript:alert(1)")).toBeNull();
    expect(originOf("")).toBeNull();
    expect(originOf(undefined)).toBeNull();
  });
});

describe("contentSecurityPolicy", () => {
  it("locks down framing, plugins, base and form targets", () => {
    const csp = contentSecurityPolicy(prod);
    for (const part of [
      "default-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "frame-src https://www.facebook.com",
      "upgrade-insecure-requests",
    ]) {
      expect(csp).toContain(part);
    }
  });

  it("frames only Facebook's video player (news posts), and no script from it", () => {
    const csp = contentSecurityPolicy(prod);
    expect(csp).toMatch(/frame-src https:\/\/www\.facebook\.com(;|$)/);
    expect(csp).not.toMatch(/script-src [^;]*facebook/);
  });

  it("allows signed Storage links for photos, and no eval in production", () => {
    const csp = contentSecurityPolicy(prod);
    expect(csp).toMatch(/img-src [^;]*https:\/\/abc\.supabase\.co/);
    expect(csp).not.toContain("unsafe-eval");
  });

  it("adds Turnstile and analytics only when they are configured", () => {
    expect(contentSecurityPolicy(prod)).not.toContain("challenges.cloudflare.com");
    const csp = contentSecurityPolicy({
      ...prod,
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: "key",
      NEXT_PUBLIC_ANALYTICS_SCRIPT_URL: "https://stats.example.net/js/script.js",
    });
    expect(csp).toMatch(/script-src [^;]*https:\/\/challenges\.cloudflare\.com/);
    expect(csp).toMatch(/frame-src https:\/\/challenges\.cloudflare\.com/);
    expect(csp).toMatch(/script-src [^;]*https:\/\/stats\.example\.net/);
  });

  it("skips the HTTPS upgrade on a plain-http site (local and e2e)", () => {
    const csp = contentSecurityPolicy({ ...prod, NEXT_PUBLIC_SITE_URL: "http://localhost:3000" });
    expect(csp).not.toContain("upgrade-insecure-requests");
  });
});

describe("securityHeaders", () => {
  it("sends HSTS only on an HTTPS site", () => {
    const keys = (env: Record<string, string>) => securityHeaders(env).map((h) => h.key);
    expect(keys(prod)).toContain("Strict-Transport-Security");
    expect(keys({ ...prod, NEXT_PUBLIC_SITE_URL: "http://localhost:3000" })).not.toContain(
      "Strict-Transport-Security",
    );
    expect(keys(prod)).toEqual(
      expect.arrayContaining(["Content-Security-Policy", "X-Content-Type-Options", "X-Frame-Options"]),
    );
  });
});
