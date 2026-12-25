/**
 * Colour tokens, as data. app/globals.css declares the same values as CSS
 * variables; tokens.test.ts fails if the two ever drift apart, and checks
 * every text/background pair below against WCAG AA.
 *
 * World: "Portrait and record". White page, night blue for names and the
 * masthead, one action blue for things you press, a pale field for the record.
 * No party colours (no red, green or yellow brand colour) until UWP
 * permission is confirmed. Swap brand values here and in globals.css.
 */
import type { ContrastUse } from "./contrast";

export type Brand = "campaign" | "fund";

export const brandColours = {
  campaign: {
    ground: "#FFFFFF", // plain white page
    "ground-2": "#EEF3F9", // pale blue-grey field for the record (figures, notes)
    ink: "#101418",
    "ink-muted": "#3D4A5C",
    rule: "#6B7A90", // borders that must be seen (3:1 on both grounds)
    "rule-soft": "#D9E1EA", // hairlines that only group
    night: "#0D2240", // night blue: masthead, names, the portrait's fade
    "on-night": "#FFFFFF",
    "night-soft": "#B9D0F0", // secondary words on night blue (title line, slogan)
    action: "#2563C9", // the one blue for things you can press
    "action-hover": "#1A4FA8",
    "on-action": "#FFFFFF",
    data: "#0D2240", // progress fill, big figures
    track: "#E3EAF3",
    // Charts on Every Dollar: money in and money out (validated as a pair for colour blindness).
    "money-in": "#2563C9",
    "money-out": "#A8623A",
  },
  fund: {
    ground: "#FFFFFF",
    "ground-2": "#F3EFF6",
    ink: "#16121A",
    "ink-muted": "#4A4253",
    rule: "#7D7386",
    "rule-soft": "#E0D8E4",
    night: "#3A2244", // aubergine: the Fund never wears night blue
    "on-night": "#FFFFFF",
    "night-soft": "#E3D2E8",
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
 * Status marks: a small plate (icon) beside the label in ink.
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
 * Notices. Info and success take each brand's colours (ground-2, ink, night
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
    add("on-night on night", c["on-night"], c.night, "text");
    add("night-soft (slogan) on night", c["night-soft"], c.night, "text");
    add("on-action on action", c["on-action"], c.action, "text");
    add("on-action on action-hover", c["on-action"], c["action-hover"], "text");
    add("action (links) on ground", c.action, c.ground, "text");
    add("action (links) on ground-2", c.action, c["ground-2"], "text");
    add("data (numbers) on ground", c.data, c.ground, "large");
    add("rule (borders) on ground", c.rule, c.ground, "ui");
    add("rule (borders) on ground-2", c.rule, c["ground-2"], "ui");
    add("data fill on track", c.data, c.track, "ui");
    add("notice rule (night) on ground-2", c.night, c["ground-2"], "ui");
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
