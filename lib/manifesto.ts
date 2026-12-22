/**
 * The manifesto ("The Plan", plan section 3): eight plans, from the Draft Manifesto
 * (25 Nov 2026), each an MDX file in
 * content/manifesto/<slug>.mdx with YAML frontmatter. This module holds the pure rules:
 * the fixed order and slugs, and the check every file's frontmatter must pass.
 * Projects link to a plan through `projects.plan_slug`, so these slugs never change.
 */

import { asDay, isDay, parseFlag, text } from "./content";
import { VILLAGE_LABELS, type Village } from "./places";

/** The eight plans, in the manifesto's order. */
export const PLAN_SLUGS = [
  "roads-water-and-power",
  "fishing-and-farming",
  "youth-and-sport",
  "care-for-elders",
  "tourism",
  "quarry-partnership",
  "community-life",
  "constituency-development-fund",
] as const;

export type PlanSlug = (typeof PLAN_SLUGS)[number];

export function isPlanSlug(value: string): value is PlanSlug {
  return (PLAN_SLUGS as readonly string[]).includes(value);
}

/** How many plans the manifesto has. */
export const PLAN_COUNT = PLAN_SLUGS.length;

/** 1-based position of the plan in the manifesto: "Plan 3". */
export function planNumber(slug: PlanSlug): number {
  return PLAN_SLUGS.indexOf(slug) + 1;
}

/** One entry in a plan's public change history. */
export type PlanChange = { date: string; change: string };

export type PlanMeta = {
  slug: PlanSlug;
  number: number;
  title: string;
  summary: string;
  villages: Village[];
  /** "YYYY-MM-DD": when the plan's words last changed (the newest change below). */
  lastUpdated: string;
  /** Newest first. Every change to a promise is listed here, openly. */
  changes: PlanChange[];
  /** True while the words are SAMPLE text, not real. */
  sample: boolean;
  /** True while the words are the draft manifesto, which may still change. */
  draft: boolean;
};

/**
 * Check one plan file's frontmatter and turn it into PlanMeta. Throws with the file and
 * field named, so a mistake in the content breaks the build and the tests, never the page.
 *
 * Rules: title and summary are text; villages lists one or more of colihaut, dublanc,
 * bioche (no repeats); sample and draft are true or false; last_updated is a real day; changes has
 * at least one entry, newest first, and the newest change is on the last_updated day
 * (so a change can't go unrecorded).
 */
export function parsePlanFrontmatter(slug: PlanSlug, raw: unknown): PlanMeta {
  const where = `content/manifesto/${slug}.mdx`;
  if (!raw || typeof raw !== "object") throw new Error(`${where}: frontmatter is missing`);
  const fm = raw as Record<string, unknown>;

  const villages = fm.villages;
  if (!Array.isArray(villages) || villages.length === 0) {
    throw new Error(`${where}: "villages" must list at least one village`);
  }
  for (const v of villages) {
    if (typeof v !== "string" || !Object.hasOwn(VILLAGE_LABELS, v)) {
      throw new Error(`${where}: unknown village "${String(v)}" (use colihaut, dublanc, bioche)`);
    }
  }
  if (new Set(villages).size !== villages.length) {
    throw new Error(`${where}: "villages" lists a village twice`);
  }

  const lastUpdated = asDay(fm.last_updated);
  if (!isDay(lastUpdated)) {
    throw new Error(`${where}: "last_updated" must be a day like 2026-12-22`);
  }

  if (!Array.isArray(fm.changes) || fm.changes.length === 0) {
    throw new Error(`${where}: "changes" must list at least the first version`);
  }
  const changes: PlanChange[] = fm.changes.map((c: unknown, i: number) => {
    const entry = (c ?? {}) as Record<string, unknown>;
    const date = asDay(entry.date);
    if (!isDay(date)) throw new Error(`${where}: changes[${i}].date must be a day`);
    return { date, change: text(entry.change, `changes[${i}].change`, where) };
  });
  for (let i = 1; i < changes.length; i++) {
    if (changes[i].date > changes[i - 1].date) {
      throw new Error(`${where}: "changes" must be newest first`);
    }
  }
  if (changes[0].date !== lastUpdated) {
    throw new Error(
      `${where}: "last_updated" (${lastUpdated}) must match the newest change (${changes[0].date})`,
    );
  }

  return {
    slug,
    number: planNumber(slug),
    title: text(fm.title, "title", where),
    summary: text(fm.summary, "summary", where),
    villages: villages as Village[],
    lastUpdated,
    changes,
    sample: parseFlag(fm.sample, "sample", where),
    draft: parseFlag(fm.draft, "draft", where),
  };
}

/** The newest last_updated across plans (for the /plan overview's own date). */
export function newestPlanUpdate(plans: readonly Pick<PlanMeta, "lastUpdated">[]): string | null {
  let newest: string | null = null;
  for (const p of plans) if (!newest || p.lastUpdated > newest) newest = p.lastUpdated;
  return newest;
}
