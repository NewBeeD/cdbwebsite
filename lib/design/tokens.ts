/**
 * Colour tokens, as data. app/globals.css declares the same values as CSS
 * variables; tokens.test.ts fails if the two ever drift apart, and checks
 * every text/background pair below against WCAG AA.
 *
 * World: "Painted boat". White hull, a deep gunwale band, a pale pinstripe.
 * No party colours (no red, green or yellow brand paint) until UWP
 * permission is confirmed. Swap brand values here and in globals.css.
 */
import type { ContrastUse } from "./contrast";

export type Brand = "campaign" | "fund";

export const brandColours = {
  campaign: {
    ground: "#FBFAF6", // hull white
    "ground-2": "#EFEDE6", // sun-bleached second layer
    ink: "#101418",
    "ink-muted": "#3D4A56",
    rule: "#75828E", // borders that must be seen (3:1 on both grounds)
    "rule-soft": "#D5DBE0", // hairlines that only group
    hull: "#0F2A47", // gunwale band: masthead and section openers
    "on-hull": "#FBFAF6",
    stripe: "#BFD9EC", // pinstripe, and the slogan on the band
    action: "#1A4E8C", // paint reserved for things you can press
    "action-hover": "#123A6A",
    "on-action": "#FFFFFF",
    data: "#0F2A47", // progress fill, big numbers
    track: "#E1E8EF",
    // Charts on Every Dollar: money in and money out (validated as a pair for colour blindness).
    "money-in": "#1F5C99",
    "money-out": "#A8623A",
  },
  fund: {
    ground: "#FAF8F5",
    "ground-2": "#EEEAEF",
    ink: "#16121A",
    "ink-muted": "#4A4253",
    rule: "#857B8D",
    "rule-soft": "#DCD5DF",
    hull: "#3A2244", // aubergine
    "on-hull": "#FAF8F5",
    stripe: "#E3D2E8",
    action: "#5E3570",
    "action-hover": "#47285A",
    "on-action": "#FFFFFF",
    data: "#3A2244",
    track: "#ECE4EF",
    "money-in": "#74509A",
    "money-out": "#A8623A",
  },
} as const satisfies Record<Brand, Record<string, string>>;

export type BrandColour = keyof (typeof brandColours)["campaign"];

/**
 * Status marks: a small painted plate (icon) beside the label in ink.
 * Shared by both brands, so no hue from either brand's family (no blue,
 * no aubergine). The plate's shape carries the stage: dashed outline
 * before work, solid outline for planning and advocacy, filled once
 * money or work is moving.
 */
export const statusColours = {
  idea: { mark: "#59636C", plate: "dashed" },
  planning: { mark: "#3D4A56", plate: "outline" },
  "seeking-funds": { mark: "#6A4312", plate: "filled" },
  "in-progress": { mark: "#1F4A54", plate: "filled" },
  completed: { mark: "#101418", plate: "filled" },
  "on-hold": { mark: "#6B3B2A", plate: "filled" },
  advocating: { mark: "#101418", plate: "outline" },
} as const;

/**
 * Notices. Info and success are painted per brand (ground-2, ink, hull
 * rule) so the Fund never shows campaign blue; warning, error and
 * emergency are shared and sit outside both brand families.
 */
export const feedbackColours = {
  warning: { bg: "#F4E9DA", fg: "#5E3A0D", rule: "#A87A3C" },
  error: { bg: "#F6E4E1", fg: "#7E2416", rule: "#B4604F" },
  emergency: { bg: "#101418", fg: "#FFFFFF", rule: "#FFFFFF" },
} as const;

export type ContrastPair = {
  label: string;
  fg: string;
  bg: string;
  use: ContrastUse;
};

/** Every text/background pair the components actually use. */
export function contrastPairs(): ContrastPair[] {
  const pairs: ContrastPair[] = [];
  for (const brand of ["campaign", "fund"] as const) {
    const c = brandColours[brand];
    const add = (label: string, fg: string, bg: string, use: ContrastUse) =>
      pairs.push({ label: `${brand}: ${label}`, fg, bg, use });
    add("ink on ground", c.ink, c.ground, "text");
    add("ink on ground-2", c.ink, c["ground-2"], "text");
    add("muted ink on ground", c["ink-muted"], c.ground, "text");
    add("muted ink on ground-2", c["ink-muted"], c["ground-2"], "text");
    add("on-hull on hull", c["on-hull"], c.hull, "text");
    add("stripe (slogan) on hull", c.stripe, c.hull, "text");
    add("on-action on action", c["on-action"], c.action, "text");
    add("on-action on action-hover", c["on-action"], c["action-hover"], "text");
    add("action (links) on ground", c.action, c.ground, "text");
    add("action (links) on ground-2", c.action, c["ground-2"], "text");
    add("data (numbers) on ground", c.data, c.ground, "large");
    add("rule (borders) on ground", c.rule, c.ground, "ui");
    add("rule (borders) on ground-2", c.rule, c["ground-2"], "ui");
    add("data fill on track", c.data, c.track, "ui");
    add("notice rule (hull) on ground-2", c.hull, c["ground-2"], "ui");
    add("action outline on ground", c.action, c.ground, "ui");
    add("money-in bars on ground", c["money-in"], c.ground, "ui");
    add("money-out bars on ground", c["money-out"], c.ground, "ui");
  }
  for (const [name, s] of Object.entries(statusColours)) {
    for (const brand of ["campaign", "fund"] as const) {
      pairs.push({
        label: `status ${name} plate on ${brand} ground`,
        fg: s.mark,
        bg: brandColours[brand].ground,
        use: "ui",
      });
    }
    if (s.plate === "filled") {
      pairs.push({
        label: `status ${name} icon on its plate`,
        fg: "#FFFFFF",
        bg: s.mark,
        use: "ui",
      });
    }
  }
  for (const [name, f] of Object.entries(feedbackColours)) {
    pairs.push({ label: `banner ${name}`, fg: f.fg, bg: f.bg, use: "text" });
  }
  return pairs;
}
