/**
 * The policy pages (plan, section 16), written as MDX in content/policies/<slug>.mdx.
 * The slugs match POLICY_LINKS in lib/site.ts (the footer), which a test checks.
 */

export const POLICY_SLUGS = [
  "privacy",
  "donations",
  "transparency",
  "terms",
  "accessibility",
] as const;

export type PolicySlug = (typeof POLICY_SLUGS)[number];

export function isPolicySlug(value: unknown): value is PolicySlug {
  return typeof value === "string" && (POLICY_SLUGS as readonly string[]).includes(value);
}

export function policyPath(slug: PolicySlug): string {
  return `/policies/${slug}`;
}
