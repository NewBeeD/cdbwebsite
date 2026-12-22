import type { MDXContent } from "mdx/types";
import { parsePageFrontmatter, type PageMeta } from "@/lib/content";
import { POLICY_SLUGS, type PolicySlug } from "@/lib/policies";
import * as accessibility from "./accessibility.mdx";
import * as donations from "./donations.mdx";
import * as privacy from "./privacy.mdx";
import * as terms from "./terms.mdx";
import * as transparency from "./transparency.mdx";

// One MDX file per policy page. A new policy needs its slug in lib/policies.ts, an import
// here and a footer link in lib/site.ts. Frontmatter is checked when this module loads,
// so a mistake fails the build.

type PolicyModule = { default: MDXContent; frontmatter: unknown };

const FILES: Record<PolicySlug, PolicyModule> = {
  privacy,
  donations,
  transparency,
  terms,
  accessibility,
};

export type Policy = PageMeta & { slug: PolicySlug; Content: MDXContent };

export const POLICIES: readonly Policy[] = POLICY_SLUGS.map((slug) => ({
  ...parsePageFrontmatter(`policies/${slug}.mdx`, FILES[slug].frontmatter),
  slug,
  Content: FILES[slug].default,
}));

export function getPolicy(slug: PolicySlug): Policy {
  return POLICIES[POLICY_SLUGS.indexOf(slug)];
}
