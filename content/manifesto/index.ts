import type { MDXContent } from "mdx/types";
import { PLAN_SLUGS, parsePlanFrontmatter, type PlanMeta, type PlanSlug } from "@/lib/manifesto";
import * as careForElders from "./care-for-elders.mdx";
import * as communityLife from "./community-life.mdx";
import * as constituencyDevelopmentFund from "./constituency-development-fund.mdx";
import * as fishingAndFarming from "./fishing-and-farming.mdx";
import * as quarryPartnership from "./quarry-partnership.mdx";
import * as roadsWaterAndPower from "./roads-water-and-power.mdx";
import * as youthAndSport from "./youth-and-sport.mdx";

// The seven plans of the manifesto. One MDX file per plan; a new plan needs its slug in
// lib/manifesto.ts (PLAN_SLUGS) and an import here. Frontmatter is checked when this
// module loads, so a mistake fails the build.

type PlanModule = { default: MDXContent; frontmatter: unknown };

const FILES: Record<PlanSlug, PlanModule> = {
  "constituency-development-fund": constituencyDevelopmentFund,
  "fishing-and-farming": fishingAndFarming,
  "youth-and-sport": youthAndSport,
  "roads-water-and-power": roadsWaterAndPower,
  "care-for-elders": careForElders,
  "community-life": communityLife,
  "quarry-partnership": quarryPartnership,
};

export type Plan = PlanMeta & { Content: MDXContent };

/** Every plan, in the manifesto's order. */
export const PLANS: readonly Plan[] = PLAN_SLUGS.map((slug) => ({
  ...parsePlanFrontmatter(slug, FILES[slug].frontmatter),
  Content: FILES[slug].default,
}));

export function getPlan(slug: PlanSlug): Plan {
  return PLANS[PLAN_SLUGS.indexOf(slug)];
}
