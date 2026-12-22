import type { MDXContent } from "mdx/types";
import { PLAN_SLUGS, parsePlanFrontmatter, type PlanMeta, type PlanSlug } from "@/lib/manifesto";
import * as careForElders from "./care-for-elders.mdx";
import * as communityLife from "./community-life.mdx";
import * as constituencyDevelopmentFund from "./constituency-development-fund.mdx";
import * as fishingAndFarming from "./fishing-and-farming.mdx";
import * as quarryPartnership from "./quarry-partnership.mdx";
import * as roadsWaterAndPower from "./roads-water-and-power.mdx";
import * as tourism from "./tourism.mdx";
import * as youthAndSport from "./youth-and-sport.mdx";

// The eight plans of the Draft Manifesto (25 Nov 2026). One MDX file per plan; a new plan needs its slug in
// lib/manifesto.ts (PLAN_SLUGS) and an import here. Frontmatter is checked when this
// module loads, so a mistake fails the build.

type PlanModule = { default: MDXContent; frontmatter: unknown };

const FILES: Record<PlanSlug, PlanModule> = {
  "roads-water-and-power": roadsWaterAndPower,
  "fishing-and-farming": fishingAndFarming,
  "youth-and-sport": youthAndSport,
  "care-for-elders": careForElders,
  tourism,
  "quarry-partnership": quarryPartnership,
  "community-life": communityLife,
  "constituency-development-fund": constituencyDevelopmentFund,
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
