import { describe, expect, it } from "vitest";
import {
  confirmationEmail,
  facebookEmbedUrl,
  formatWhatsApp,
  newsHref,
  normaliseWhatsApp,
  pageCount,
  parseNewsFilters,
  parseSignup,
  parseStopContact,
  parseVideoUrl,
  postExcerpt,
  sendListCsv,
  SIGNUP_CONSENT_TEXT,
  withNewsFilter,
} from "./news";

function form(entries: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.set(k, v);
  return f;
}

describe("news filters", () => {
  it("reads village, project and page from the address, ignoring anything else", () => {
    expect(parseNewsFilters({ village: "Bioche", project: "sample-court", page: "2" })).toEqual({
      village: "bioche",
      project: "sample-court",
      page: 2,
    });
    expect(parseNewsFilters({ village: "roseau", project: "../x", page: "0", other: "1" })).toEqual(
      {},
    );
    expect(parseNewsFilters({ page: "1" })).toEqual({});
    expect(parseNewsFilters({ page: "99999" })).toEqual({});
  });

  it("writes links in one order, and a new filter goes back to page 1", () => {
    expect(newsHref({})).toBe("/news");
    expect(newsHref({ project: "p", village: "dublanc", page: 3 })).toBe(
      "/news?village=dublanc&project=p&page=3",
    );
    expect(withNewsFilter({ village: "bioche", page: 4 }, "project", "p")).toEqual({
      village: "bioche",
      project: "p",
    });
    expect(withNewsFilter({ village: "bioche" }, "village", undefined)).toEqual({});
  });

  it("always has at least one page", () => {
    expect(pageCount(0)).toBe(1);
    expect(pageCount(10)).toBe(1);
    expect(pageCount(11)).toBe(2);
  });
});

describe("postExcerpt", () => {
  it("drops the marks and keeps short posts whole", () => {
    expect(postExcerpt("**Done.** The [fence](https://example.com) is up.")).toBe(
      "Done. The fence is up.",
    );
  });

  it("cuts long posts at a word, with an ellipsis", () => {
    const body = "word ".repeat(100);
    const out = postExcerpt(body, 50);
    expect(out.length).toBeLessThanOrEqual(51);
    expect(out.endsWith("word…")).toBe(true);
  });
});

describe("parseVideoUrl", () => {
  it("accepts the links Facebook gives for one video, cleaned to www.facebook.com", () => {
    expect(parseVideoUrl("https://www.facebook.com/SamplePage/videos/1234567890/")).toEqual({
      ok: true,
      url: "https://www.facebook.com/SamplePage/videos/1234567890/",
    });
    expect(parseVideoUrl("https://m.facebook.com/watch/?v=123&ref=sharing")).toEqual({
      ok: true,
      url: "https://www.facebook.com/watch/?v=123",
    });
    expect(parseVideoUrl("https://web.facebook.com/reel/987654?mibextid=abc")).toEqual({
      ok: true,
      url: "https://www.facebook.com/reel/987654",
    });
    expect(parseVideoUrl(" https://www.facebook.com/share/v/AbC_12-x/ ")).toEqual({
      ok: true,
      url: "https://www.facebook.com/share/v/AbC_12-x/",
    });
    expect(parseVideoUrl("https://fb.watch/AbC123/?x=1")).toEqual({
      ok: true,
      url: "https://fb.watch/AbC123/",
    });
  });

  it("refuses other sites, other Facebook pages and junk", () => {
    for (const bad of [
      "",
      "not a link",
      "javascript:alert(1)",
      "https://www.youtube.com/watch?v=abc",
      "https://facebook.com.evil.example/SamplePage/videos/1",
      "https://www.facebook.com/SamplePage",
      "https://www.facebook.com/watch/?v=abc",
      `https://www.facebook.com/SamplePage/videos/${"1".repeat(600)}`,
    ]) {
      expect(parseVideoUrl(bad).ok).toBe(false);
    }
  });

  it("builds Facebook's player address from a stored link", () => {
    const src = new URL(facebookEmbedUrl("https://www.facebook.com/watch/?v=123"));
    expect(src.origin).toBe("https://www.facebook.com");
    expect(src.pathname).toBe("/plugins/video.php");
    expect(src.searchParams.get("href")).toBe("https://www.facebook.com/watch/?v=123");
  });
});

describe("WhatsApp numbers", () => {
  it("are stored one way however they are typed", () => {
    for (const typed of [
      "767 555 0100",
      "(767) 555-0100",
      "555 0100",
      "+1 767 555 0100",
      "1-767-555-0100",
    ]) {
      expect(normaliseWhatsApp(typed)).toBe("+17675550100");
    }
    expect(normaliseWhatsApp("+44 7700 900123")).toBe("+447700900123");
    expect(normaliseWhatsApp("0044 7700 900123")).toBe("+447700900123");
  });

  it("refuse what can't be a number", () => {
    for (const bad of ["", "12", "call me", "+0 123 4567", "7675550100x", "12345678"]) {
      expect(normaliseWhatsApp(bad)).toBeNull();
    }
  });

  it("show North American numbers in groups for the admin", () => {
    expect(formatWhatsApp("+17675550100")).toBe("+1 767 555 0100");
    expect(formatWhatsApp("+447700900123")).toBe("+447700900123");
  });
});

describe("parseSignup", () => {
  it("needs the consent tick, and stores the exact words agreed to", () => {
    const no = parseSignup(form({ channel: "email", email: "Sample@Example.test" }));
    expect(no.ok).toBe(false);
    if (!no.ok) expect(no.errors.consent).toBeTruthy();

    const yes = parseSignup(
      form({ channel: "email", email: "Sample@Example.test", consent: "yes", village: "bioche" }),
    );
    expect(yes).toEqual({
      ok: true,
      value: {
        channel: "email",
        contact: "sample@example.test",
        name: null,
        village: "bioche",
        consentText: SIGNUP_CONSENT_TEXT.email,
      },
    });
  });

  it("checks only the box for the way chosen", () => {
    const wa = parseSignup(
      form({ channel: "whatsapp", phone: "767 555 0100", email: "junk", consent: "yes" }),
    );
    expect(wa.ok && wa.value.contact).toBe("+17675550100");
    expect(wa.ok && wa.value.consentText).toBe(SIGNUP_CONSENT_TEXT.whatsapp);

    const bad = parseSignup(form({ channel: "whatsapp", phone: "abc", consent: "yes" }));
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.errors.phone).toBeTruthy();

    const none = parseSignup(form({ consent: "yes" }));
    expect(none.ok).toBe(false);
    if (!none.ok) expect(none.errors.channel).toBeTruthy();
  });

  it("refuses an unknown village and an over-long name", () => {
    const r = parseSignup(
      form({
        channel: "email",
        email: "a@example.test",
        consent: "yes",
        village: "roseau",
        name: "n".repeat(101),
      }),
    );
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.village).toBeTruthy();
      expect(r.errors.name).toBeTruthy();
    }
  });
});

describe("stopping and the send list", () => {
  it("tells an email address from a number", () => {
    expect(parseStopContact(" A@Example.test ")).toEqual({
      channel: "email",
      contact: "a@example.test",
    });
    expect(parseStopContact("767 555 0100")).toEqual({
      channel: "whatsapp",
      contact: "+17675550100",
    });
    expect(parseStopContact("hello")).toBeNull();
  });

  it("puts both links in the confirmation email", () => {
    const { text } = confirmationEmail({ confirm: "https://x/c", stop: "https://x/s" });
    expect(text).toContain("https://x/c");
    expect(text).toContain("https://x/s");
  });

  it("writes a safe CSV (numbers can't run as sums)", () => {
    const csv = sendListCsv("whatsapp", [
      {
        contact: "+17675550100",
        name: "=cmd",
        village: "dublanc",
        confirmedAt: new Date("2026-12-20T12:00:00Z"),
      },
    ]);
    expect(csv).toBe(
      "whatsapp,name,village,confirmed\r\n'+17675550100,'=cmd,Dublanc,2026-12-20\r\n",
    );
  });
});
