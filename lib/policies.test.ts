import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { parsePageFrontmatter } from "./content";
import { POLICY_SLUGS, policyPath } from "./policies";
import { POLICY_LINKS } from "./site";

const dir = join(import.meta.dirname, "..", "content/policies");

function read(slug: string): { frontmatter: unknown; body: string } {
  const source = readFileSync(join(dir, `${slug}.mdx`), "utf8");
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(source);
  if (!match) throw new Error(`${slug}.mdx has no frontmatter`);
  return { frontmatter: parse(match[1]), body: match[2] };
}

describe("the policy pages", () => {
  it("has one MDX file per policy, and no strays", () => {
    const files = readdirSync(dir)
      .filter((f) => f.endsWith(".mdx"))
      .map((f) => f.replace(/\.mdx$/, ""))
      .sort();
    expect(files).toEqual([...POLICY_SLUGS].sort());
  });

  it("matches the footer's policy links", () => {
    expect(POLICY_LINKS.map((l) => l.href)).toEqual(POLICY_SLUGS.map(policyPath));
  });

  it.each(POLICY_SLUGS)("%s has valid frontmatter", (slug) => {
    const meta = parsePageFrontmatter(`policies/${slug}.mdx`, read(slug).frontmatter);
    expect(meta.title.length).toBeGreaterThan(0);
  });

  it("leaves the donation limits visibly blank until they are decided", () => {
    // Prettier writes the blanks as EC$\_\_\_ in the source; they show as EC$___.
    const body = read("donations").body.replace(/\\_/g, "_");
    expect(body).toContain("Anonymous gifts are accepted up to EC$___.");
    expect(body).toContain("over EC$___ is reviewed by the second approver");
  });

  it("promises never to sell or share people's information", () => {
    expect(read("privacy").body).toMatch(/never sell your information, and we never share it/);
  });
});
