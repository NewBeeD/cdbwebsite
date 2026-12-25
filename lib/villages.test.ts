import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { isVillage, parseVillageFrontmatter, villagePath, VILLAGES } from "./villages";

const dir = join(import.meta.dirname, "..", "content", "villages");

function frontmatterOf(file: string): unknown {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(readFileSync(file, "utf8"));
  if (!match) throw new Error(`${file} has no frontmatter`);
  return parse(match[1]);
}

const good = {
  village: "dublanc",
  description: "SAMPLE text.",
  last_updated: "2026-12-25",
  sample: true,
  needs: [{ said: "SAMPLE need", source: "SAMPLE meeting", syndicate: true }],
  groups: [
    { name: "SAMPLE Church", kind: "church" },
    { name: "SAMPLE Council", kind: "council", about: "Meets monthly." },
  ],
};

describe("village pages", () => {
  it("paths and slugs", () => {
    expect(villagePath("dublanc")).toBe("/villages/dublanc");
    expect(isVillage("bioche")).toBe(true);
    expect(isVillage("syndicate")).toBe(false);
  });

  it("has exactly one MDX file per village, each with valid frontmatter", () => {
    const files = readdirSync(dir)
      .filter((f) => f.endsWith(".mdx"))
      .map((f) => f.replace(/\.mdx$/, ""))
      .sort();
    expect(files).toEqual([...VILLAGES].sort());
    for (const v of VILLAGES) {
      expect(parseVillageFrontmatter(v, frontmatterOf(join(dir, `${v}.mdx`))).village).toBe(v);
    }
  });

  it("reads needs and groups, councils first", () => {
    const meta = parseVillageFrontmatter("dublanc", good);
    expect(meta.needs).toEqual([
      { said: "SAMPLE need", source: "SAMPLE meeting", syndicate: true, confirm: false },
    ]);
    expect(meta.groups.map((g) => g.name)).toEqual(["SAMPLE Council", "SAMPLE Church"]);
    expect(meta.groups[1].about).toBeNull();
  });

  it("refuses bad frontmatter", () => {
    expect(() => parseVillageFrontmatter("bioche", good)).toThrow(/"village" must be bioche/);
    expect(() =>
      parseVillageFrontmatter("dublanc", { ...good, needs: [{ said: "No source" }] }),
    ).toThrow(/source/);
    expect(() =>
      parseVillageFrontmatter("colihaut", {
        ...good,
        village: "colihaut",
        needs: [{ said: "x", source: "y", syndicate: true }],
      }),
    ).toThrow(/Syndicate/);
    expect(() =>
      parseVillageFrontmatter("dublanc", { ...good, groups: [{ name: "x", kind: "party" }] }),
    ).toThrow(/kind/);
    expect(() => parseVillageFrontmatter("dublanc", { ...good, last_updated: "soon" })).toThrow(
      /last_updated/,
    );
  });
});
