import { afterEach, describe, expect, it, vi } from "vitest";
import { absoluteUrl, isCurrentNav, MAIN_NAV, mainNav, whatsAppChannelUrl } from "./site";

afterEach(() => vi.unstubAllEnvs());

describe("isCurrentNav", () => {
  it("marks Home only on the home page", () => {
    expect(isCurrentNav("/", "/")).toBe(true);
    expect(isCurrentNav("/", "/projects")).toBe(false);
  });

  it("marks a section on its own pages, not on look-alikes", () => {
    expect(isCurrentNav("/projects", "/projects")).toBe(true);
    expect(isCurrentNav("/projects", "/projects/bioche-court")).toBe(true);
    expect(isCurrentNav("/plan", "/planning")).toBe(false);
  });
});

describe("links from env", () => {
  it("builds absolute share URLs from the site URL", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.test/");
    expect(absoluteUrl("/projects")).toBe("https://example.test/projects");
    expect(absoluteUrl("about")).toBe("https://example.test/about");
  });

  it("hides the WhatsApp channel until a real link is set", () => {
    vi.stubEnv("NEXT_PUBLIC_WHATSAPP_CHANNEL_URL", "");
    expect(whatsAppChannelUrl()).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_WHATSAPP_CHANNEL_URL", "javascript:alert(1)");
    expect(whatsAppChannelUrl()).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_WHATSAPP_CHANNEL_URL", "https://whatsapp.com/channel/abc");
    expect(whatsAppChannelUrl()).toBe("https://whatsapp.com/channel/abc");
  });
});

it("the menu has the ten sections in order", () => {
  expect(MAIN_NAV.map((n) => n.label)).toEqual([
    "Home",
    "The Plan",
    "Projects",
    "Villages",
    "News",
    "Every Dollar",
    "Events",
    "About",
    "Get involved / Donate",
    "Contact",
  ]);
});

it("puts the emergency page first in emergency mode, as a plain link", () => {
  expect(mainNav(false)).toBe(MAIN_NAV);
  const nav = mainNav(true);
  expect(nav[0]).toEqual({ href: "/emergency", label: "Emergency", plain: true });
  expect(nav.slice(1)).toEqual(MAIN_NAV);
});
