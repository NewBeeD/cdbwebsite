import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio, minimumFor } from "./contrast";
import { brandColours, contrastPairs, feedbackColours, statusColours } from "./tokens";

const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8").toLowerCase();

function block(selector: string): string {
  const start = css.indexOf(`${selector} {`);
  expect(start, `missing ${selector} block in globals.css`).toBeGreaterThan(-1);
  return css.slice(start, css.indexOf("}", start));
}

describe("contrast", () => {
  it("matches known WCAG values", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
  });

  it.each(contrastPairs())("$label meets AA", ({ fg, bg, use }) => {
    expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(minimumFor(use));
  });
});

describe("globals.css agrees with tokens.ts", () => {
  it.each(["campaign", "fund"] as const)("%s brand colours", (brand) => {
    const body = block(`[data-brand="${brand}"]`);
    for (const [name, hex] of Object.entries(brandColours[brand])) {
      expect(body, `--c-${name}`).toContain(`--c-${name}: ${hex.toLowerCase()};`);
    }
  });

  it("status and banner colours", () => {
    for (const [name, s] of Object.entries(statusColours)) {
      expect(css).toContain(`--s-${name}: ${s.mark.toLowerCase()};`);
    }
    for (const [name, f] of Object.entries(feedbackColours)) {
      expect(css).toContain(`--f-${name}-bg: ${f.bg.toLowerCase()};`);
      expect(css).toContain(`--f-${name}-fg: ${f.fg.toLowerCase()};`);
    }
  });
});
