import { describe, expect, it } from "vitest";
import { analyticsScript } from "./analytics";

describe("analyticsScript", () => {
  it("is off unless provider and an https script are set", () => {
    expect(analyticsScript({})).toBeNull();
    expect(analyticsScript({ NEXT_PUBLIC_ANALYTICS_PROVIDER: "plausible" })).toBeNull();
    expect(
      analyticsScript({
        NEXT_PUBLIC_ANALYTICS_PROVIDER: "plausible",
        NEXT_PUBLIC_ANALYTICS_SCRIPT_URL: "http://plausible.io/js/script.js",
        NEXT_PUBLIC_ANALYTICS_DOMAIN: "example.org",
      }),
    ).toBeNull();
    expect(
      analyticsScript({
        NEXT_PUBLIC_ANALYTICS_PROVIDER: "google",
        NEXT_PUBLIC_ANALYTICS_SCRIPT_URL: "https://example.org/x.js",
      }),
    ).toBeNull();
  });

  it("Plausible uses the domain, else the site's host, never localhost", () => {
    const base = {
      NEXT_PUBLIC_ANALYTICS_PROVIDER: "Plausible",
      NEXT_PUBLIC_ANALYTICS_SCRIPT_URL: "https://plausible.io/js/script.js",
    };
    expect(analyticsScript({ ...base, NEXT_PUBLIC_SITE_URL: "https://www.example.org/" })).toEqual({
      src: "https://plausible.io/js/script.js",
      attributes: { "data-domain": "www.example.org" },
    });
    expect(
      analyticsScript({ ...base, NEXT_PUBLIC_ANALYTICS_DOMAIN: "example.org" })?.attributes,
    ).toEqual({ "data-domain": "example.org" });
    expect(analyticsScript({ ...base, NEXT_PUBLIC_SITE_URL: "http://localhost:3000" })).toBeNull();
  });

  it("Umami needs a website id and honours Do Not Track", () => {
    const base = {
      NEXT_PUBLIC_ANALYTICS_PROVIDER: "umami",
      NEXT_PUBLIC_ANALYTICS_SCRIPT_URL: "https://stats.example.net/script.js",
      NEXT_PUBLIC_SITE_URL: "https://example.org",
    };
    expect(analyticsScript(base)).toBeNull();
    expect(analyticsScript({ ...base, NEXT_PUBLIC_ANALYTICS_WEBSITE_ID: "abc-123" })).toEqual({
      src: "https://stats.example.net/script.js",
      attributes: {
        "data-website-id": "abc-123",
        "data-do-not-track": "true",
        "data-domains": "example.org",
      },
    });
  });
});
