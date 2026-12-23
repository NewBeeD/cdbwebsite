import { describe, expect, it } from "vitest";
import type { EmergencyItem } from "./emergency";
import {
  EMERGENCY_PAGE_BUDGET,
  esc,
  renderEmergencyPage,
  type EmergencyPageInput,
} from "./emergency-page";

const at = new Date("2026-12-20T14:00:00Z");

function item(i: number, over: Partial<EmergencyItem> = {}): EmergencyItem {
  const kinds = ["phone_number", "shelter", "road", "supply"] as const;
  const kind = kinds[i % 4];
  return {
    id: `id-${i}`,
    kind,
    village: (["colihaut", "dublanc", "bioche", null] as const)[i % 4],
    position: i,
    name: `SAMPLE item ${i} with a fairly long name for its list`,
    details: "SAMPLE details: open from 6 am, bring water, bedding and any medicines you need.",
    phone: "767 555 0100",
    status: kind === "phone_number" ? null : "open",
    isSample: true,
    updatedAt: at,
    ...over,
  };
}

function input(over: Partial<EmergencyPageInput> = {}): EmergencyPageInput {
  return {
    siteName: "Danphil Daniel",
    url: "https://example.test/emergency",
    emergency: { on: true, message: "SAMPLE storm warning.\nStay indoors.", postedAt: at },
    items: [item(0), item(1), item(2), item(3)],
    relief: { donateHref: "/donate?for=relief", moneyHref: "/every-dollar?project=relief" },
    whatsappUrl: "https://whatsapp.com/channel/SAMPLE",
    facebookUrl: null,
    lastUpdated: at,
    check: { kind: "idle" },
    ...over,
  };
}

describe("the emergency page", () => {
  it("stays well under 30 KB even with a long list, and has no scripts or outside files", () => {
    const many = Array.from({ length: 80 }, (_, i) => item(i));
    const html = renderEmergencyPage(input({ items: many }));
    expect(Buffer.byteLength(html, "utf8")).toBeLessThan(EMERGENCY_PAGE_BUDGET);
    expect(html).not.toMatch(/<script/i);
    expect(html).not.toMatch(/<link rel="stylesheet"|<img|@import|url\(/i);
  });

  it("shows the emergency message, each section, and status in words", () => {
    const html = renderEmergencyPage(input());
    expect(html).toContain("Emergency update");
    expect(html).toContain("SAMPLE storm warning.<br>Stay indoors.");
    for (const id of ["numbers", "shelters", "roads", "supplies", "check", "relief"]) {
      expect(html).toContain(`id="${id}"`);
    }
    expect(html).toContain('<span class="s">Open</span>');
    expect(html).toContain('href="tel:7675550100"');
    expect(html).toContain("Dublanc (including Syndicate)");
    expect(html).toContain("(SAMPLE)");
    expect(html).toContain("Last updated:");
    expect(html).toContain("https://wa.me/?text=");
  });

  it("says when there is no emergency, and leaves relief out until it is set up", () => {
    const html = renderEmergencyPage(
      input({ emergency: { on: false, message: null, postedAt: null }, relief: null }),
    );
    expect(html).toContain("No emergency right now.");
    expect(html).not.toContain("Emergency update");
    expect(html).not.toContain('id="relief"');
  });

  it("escapes everything typed by staff or visitors", () => {
    const html = renderEmergencyPage(
      input({
        items: [item(1, { name: '<img src=x onerror="alert(1)">' })],
        check: {
          kind: "invalid",
          errors: { personName: "Tell us who to check on." },
          values: { whereabouts: '"><script>alert(1)</script>' },
        },
      }),
    );
    expect(html).not.toContain("<img src=x");
    expect(html).not.toMatch(/<script>alert/);
    expect(html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
    expect(esc(`<a href='x'>&</a>`)).toBe("&lt;a href=&#39;x&#39;&gt;&amp;&lt;/a&gt;");
  });

  it("marks the form's mistakes and keeps the answers", () => {
    const html = renderEmergencyPage(
      input({
        check: {
          kind: "invalid",
          errors: { village: "Choose their village." },
          values: { personName: "SAMPLE Auntie", village: "" },
        },
      }),
    );
    expect(html).toContain("Please check the answers marked below.");
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('id="f-village-e"');
    expect(html).toContain('value="SAMPLE Auntie"');
    expect(html).toContain('method="post"');
  });

  it("thanks the sender instead of showing the form again", () => {
    const html = renderEmergencyPage(input({ check: { kind: "sent" } }));
    expect(html).toContain("Your request has reached our volunteers.");
    expect(html).not.toContain("<form");
  });

  it("says so when the lists can't be loaded", () => {
    const html = renderEmergencyPage(input({ items: [], unavailable: true }));
    expect(html).toContain("couldn&#39;t be loaded just now");
  });
});
