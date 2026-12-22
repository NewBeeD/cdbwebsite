import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { parsePageFrontmatter } from "./content";
import {
  isPlanSlug,
  newestPlanUpdate,
  parsePlanFrontmatter,
  PLAN_SLUGS,
  planNumber,
} from "./manifesto";
import { VILLAGE_PROMISES } from "./village-promises";

const root = join(import.meta.dirname, "..");
const manifestoDir = join(root, "content/manifesto");

/** The YAML between the opening --- lines, parsed the way remark-mdx-frontmatter does. */
function frontmatterOf(file: string): unknown {
  const source = readFileSync(file, "utf8");
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(source);
  if (!match) throw new Error(`${file} has no frontmatter`);
  return parse(match[1]);
}

const good = {
  title: "Roads",
  summary: "SAMPLE text.",
  villages: ["colihaut", "dublanc"],
  sample: true,
  last_updated: "2026-12-22",
  changes: [
    { date: "2026-12-22", change: "Second" },
    { date: "2026-11-01", change: "First" },
  ],
};

describe("the manifesto files", () => {
  it("has exactly one MDX file per plan, and no strays", () => {
    const files = readdirSync(manifestoDir)
      .filter((f) => f.endsWith(".mdx"))
      .map((f) => f.replace(/\.mdx$/, ""))
      .sort();
    expect(files).toEqual([...PLAN_SLUGS].sort());
  });

  it.each(PLAN_SLUGS)("%s has valid frontmatter", (slug) => {
    const meta = parsePlanFrontmatter(slug, frontmatterOf(join(manifestoDir, `${slug}.mdx`)));
    expect(meta.slug).toBe(slug);
    expect(meta.changes.length).toBeGreaterThan(0);
  });

  it.each(PLAN_SLUGS)("%s follows the plan's structure", (slug) => {
    const body = readFileSync(join(manifestoDir, `${slug}.mdx`), "utf8");
    for (const heading of [
      "## The problem, in plain words",
      "## What I propose",
      "## Who benefits",
      "## How it will be paid for",
      "## What I can do now, and what needs government",
      "### What I can do now",
      "### What needs government",
    ]) {
      expect(body).toContain(heading);
    }
  });

  it("the About page has valid frontmatter", () => {
    const meta = parsePageFrontmatter("about.mdx", frontmatterOf(join(root, "content/about.mdx")));
    expect(meta.title).toBe("About Danphil");
  });

  it("every plan_slug used by the seed is a real plan", () => {
    const seed = readFileSync(join(root, "prisma/seed.ts"), "utf8");
    const used = [...seed.matchAll(/planSlug:\s*"([^"]+)"/g)].map((m) => m[1]);
    expect(used.length).toBeGreaterThan(0);
    for (const slug of used) expect(isPlanSlug(slug), slug).toBe(true);
  });
});

describe("parsePlanFrontmatter", () => {
  it("reads good frontmatter and numbers the plan", () => {
    const meta = parsePlanFrontmatter("roads-water-and-power", good);
    expect(meta).toMatchObject({
      number: 4,
      title: "Roads",
      villages: ["colihaut", "dublanc"],
      lastUpdated: "2026-12-22",
      sample: true,
    });
  });

  it("accepts unquoted YAML dates", () => {
    const meta = parsePlanFrontmatter(
      "care-for-elders",
      parse(`
title: T
summary: S
villages: [bioche]
last_updated: 2026-12-22
changes:
  - date: 2026-12-22
    change: First
`),
    );
    expect(meta.lastUpdated).toBe("2026-12-22");
    expect(meta.changes[0].date).toBe("2026-12-22");
    expect(meta.sample).toBe(false);
  });

  const bad: [string, Record<string, unknown>, RegExp][] = [
    ["no title", { ...good, title: " " }, /"title"/],
    ["no villages", { ...good, villages: [] }, /villages/],
    ["an unknown village", { ...good, villages: ["syndicate"] }, /unknown village "syndicate"/],
    ["a repeated village", { ...good, villages: ["bioche", "bioche"] }, /twice/],
    ["a bad day", { ...good, last_updated: "2026-02-30" }, /last_updated/],
    ["no change history", { ...good, changes: [] }, /changes/],
    [
      "history out of order",
      { ...good, changes: [...good.changes].reverse(), last_updated: "2026-11-01" },
      /newest first/,
    ],
    ["an unrecorded change", { ...good, last_updated: "2026-12-23" }, /must match the newest/],
    ["a non-boolean sample", { ...good, sample: "yes" }, /sample/],
  ];
  it.each(bad)("rejects %s", (_name, raw, message) => {
    expect(() => parsePlanFrontmatter("community-life", raw)).toThrow(message);
  });

  it("names the file when frontmatter is missing", () => {
    expect(() => parsePlanFrontmatter("community-life", undefined)).toThrow(
      "content/manifesto/community-life.mdx",
    );
  });
});

describe("plan helpers", () => {
  it("numbers plans in manifesto order, 1 to 7", () => {
    expect(PLAN_SLUGS).toHaveLength(7);
    expect(planNumber("constituency-development-fund")).toBe(1);
    expect(planNumber("quarry-partnership")).toBe(7);
  });

  it("finds the newest update", () => {
    expect(newestPlanUpdate([{ lastUpdated: "2026-01-02" }, { lastUpdated: "2026-03-01" }])).toBe(
      "2026-03-01",
    );
    expect(newestPlanUpdate([])).toBeNull();
  });
});

describe("promises by village", () => {
  it("lists the three villages, Dublanc first as in the plan", () => {
    expect(VILLAGE_PROMISES.map((v) => v.village)).toEqual(["dublanc", "colihaut", "bioche"]);
    expect(VILLAGE_PROMISES[0].heading).toBe("Dublanc (including Syndicate)");
  });

  it("marks Syndicate's electricity and roads as Syndicate commitments, and only those", () => {
    const syndicate = VILLAGE_PROMISES.flatMap((v) =>
      v.promises.filter((p) => p.syndicate).map((p) => ({ village: v.village, title: p.title })),
    );
    expect(syndicate).toEqual([
      { village: "dublanc", title: "Electricity for Syndicate" },
      { village: "dublanc", title: "Roads in Syndicate" },
    ]);
  });

  it("names no promise twice in a village", () => {
    for (const v of VILLAGE_PROMISES) {
      const titles = v.promises.map((p) => p.title);
      expect(new Set(titles).size).toBe(titles.length);
    }
  });
});
