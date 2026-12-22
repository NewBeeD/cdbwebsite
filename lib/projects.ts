/**
 * The project tracker's pure rules (plan, section 4): the filters kept in the URL, the
 * order projects are listed in, a project's money box, and volunteer totals.
 * Database reads live in projects.server.ts.
 */

import { summariseMoney, type MoneyGroup, type MoneySummary } from "./ledger";
import { isPlanSlug, type PlanSlug } from "./manifesto";
import type { DbProjectStatus, Village } from "./places";

export const TRACKER_PATH = "/projects";

/** Live work first, then what is still being prepared, then what is finished. */
export const STATUS_ORDER: readonly DbProjectStatus[] = [
  "in_progress",
  "advocating",
  "seeking_funds",
  "planning",
  "on_hold",
  "idea",
  "completed",
];

export function byStatusThenName<T extends { status: DbProjectStatus; name: string }>(
  a: T,
  b: T,
): number {
  return (
    STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) ||
    a.name.localeCompare(b.name, "en")
  );
}

// ---------------------------------------------------------------------------
// Filters in the URL: /projects?village=bioche&plan=youth-and-sport&status=in-progress
// ---------------------------------------------------------------------------

export const VILLAGES: readonly Village[] = ["colihaut", "dublanc", "bioche"];

export type ProjectFilters = {
  village?: Village;
  plan?: PlanSlug;
  status?: DbProjectStatus;
};

export type FilterKey = keyof ProjectFilters;

/** The URL writes statuses with hyphens ("in-progress"), like the design system. */
export function statusToParam(status: DbProjectStatus): string {
  return status.replace("_", "-");
}

function statusFromParam(value: string): DbProjectStatus | undefined {
  const s = value.replace("-", "_");
  return (STATUS_ORDER as readonly string[]).includes(s) ? (s as DbProjectStatus) : undefined;
}

type SearchParams = Record<string, string | string[] | undefined>;

function first(v: string | string[] | undefined): string | undefined {
  const s = Array.isArray(v) ? v[0] : v;
  return s?.trim().toLowerCase() || undefined;
}

/**
 * Filters from the page's search params. Anything unknown is ignored, so an old or
 * mistyped shared link still opens the tracker (just less filtered).
 */
export function parseProjectFilters(params: SearchParams): ProjectFilters {
  const filters: ProjectFilters = {};
  const village = first(params.village);
  if (village && (VILLAGES as readonly string[]).includes(village)) {
    filters.village = village as Village;
  }
  const plan = first(params.plan);
  if (plan && isPlanSlug(plan)) filters.plan = plan;
  const status = first(params.status);
  const parsedStatus = status ? statusFromParam(status) : undefined;
  if (parsedStatus) filters.status = parsedStatus;
  return filters;
}

/** A tracker link with these filters, always in the same order so links compare equal. */
export function trackerHref(filters: ProjectFilters): string {
  const q = new URLSearchParams();
  if (filters.village) q.set("village", filters.village);
  if (filters.plan) q.set("plan", filters.plan);
  if (filters.status) q.set("status", statusToParam(filters.status));
  const s = q.toString();
  return s ? `${TRACKER_PATH}?${s}` : TRACKER_PATH;
}

/** The current filters with one changed (or cleared, with `undefined`). */
export function withFilter<K extends FilterKey>(
  filters: ProjectFilters,
  key: K,
  value: ProjectFilters[K] | undefined,
): ProjectFilters {
  const next = { ...filters };
  if (value === undefined) delete next[key];
  else next[key] = value;
  return next;
}

export type FilterableProject = {
  villages: readonly Village[];
  planSlug: string | null;
  status: DbProjectStatus;
};

/** Projects that match every filter given. A project in several villages matches each. */
export function matchesFilters(p: FilterableProject, f: ProjectFilters): boolean {
  if (f.village && !p.villages.includes(f.village)) return false;
  if (f.plan && p.planSlug !== f.plan) return false;
  if (f.status && p.status !== f.status) return false;
  return true;
}

export function filterProjects<T extends FilterableProject>(
  projects: readonly T[],
  filters: ProjectFilters,
): T[] {
  return projects.filter((p) => matchesFilters(p, filters));
}

/**
 * How many projects each choice of `key` would show, given the other filters as they are.
 * So the counts on the chips are what you'd actually get by tapping them.
 */
export function countBy<K extends FilterKey>(
  projects: readonly FilterableProject[],
  filters: ProjectFilters,
  key: K,
  options: readonly NonNullable<ProjectFilters[K]>[],
): Map<NonNullable<ProjectFilters[K]>, number> {
  const others = withFilter(filters, key, undefined);
  const counts = new Map<NonNullable<ProjectFilters[K]>, number>();
  for (const option of options) {
    const f = withFilter(others, key, option);
    counts.set(option, projects.filter((p) => matchesFilters(p, f)).length);
  }
  return counts;
}

export function hasFilters(f: ProjectFilters): boolean {
  return Boolean(f.village || f.plan || f.status);
}

// ---------------------------------------------------------------------------
// Money for one project
// ---------------------------------------------------------------------------

export type ProjectMoney = MoneySummary & {
  /** What the project needs in all, or null while it isn't costed. */
  budgetCents: number | null;
};

/** Raised, spent and balance for one project's approved entries, beside its budget. */
export function projectMoney(
  groups: readonly MoneyGroup[],
  budgetCents: number | null,
): ProjectMoney {
  return { ...summariseMoney(groups), budgetCents };
}

/**
 * How much of the budget is raised, as a whole percent for the money bar. Null without a
 * budget. Capped at 100 for the bar's width; `over` says when more than the budget came in.
 */
export function fundedShare(
  raisedCents: number,
  budgetCents: number | null,
): { percent: number; over: boolean } | null {
  if (budgetCents === null || budgetCents <= 0) return null;
  const exact = (Math.max(raisedCents, 0) / budgetCents) * 100;
  let percent = Math.min(100, Math.round(exact));
  // Like the progress bar: rounding never claims a goal that isn't met, or hides a start.
  if (raisedCents < budgetCents && percent >= 100) percent = 99;
  if (raisedCents > 0 && percent <= 0) percent = 1;
  return { percent, over: raisedCents > budgetCents };
}

// ---------------------------------------------------------------------------
// Volunteers: counted, never listed
// ---------------------------------------------------------------------------

export type VolunteerTotals = { sessions: number; turnouts: number; hours: number };

/**
 * Totals across volunteer sessions. `turnouts` adds each session's head-count, so the same
 * person coming twice counts twice ("32 turn-outs"), which is all we can honestly say
 * without keeping a list of names.
 */
export function volunteerTotals(
  sessions: readonly { peopleCount: number; hours: number }[],
): VolunteerTotals {
  return sessions.reduce(
    (t, s) => ({
      sessions: t.sessions + 1,
      turnouts: t.turnouts + s.peopleCount,
      hours: Math.round((t.hours + s.hours) * 10) / 10,
    }),
    { sessions: 0, turnouts: 0, hours: 0 },
  );
}

/** "36 hours", "1 hour", "7.5 hours". */
export function hoursLabel(hours: number): string {
  const n = Number.isInteger(hours) ? String(hours) : hours.toFixed(1);
  return `${n} ${hours === 1 ? "hour" : "hours"}`;
}

// ---------------------------------------------------------------------------
// Words
// ---------------------------------------------------------------------------

export const ADVOCACY_TYPE_LABELS = {
  letter: "Letter",
  meeting: "Meeting",
  petition: "Petition",
  follow_up: "Follow-up",
} as const;

export const PARTNER_KIND_LABELS = {
  business: "Business",
  diaspora: "Diaspora",
  ngo: "NGO",
  village_council: "Village council",
  cooperative: "Cooperative",
  church: "Church",
  school: "School",
  government: "Government",
  other: "Partner",
} as const;

export const PHOTO_STAGE_LABELS = { before: "Before", during: "During", after: "After" } as const;

export const BUCKET_BOOKS = {
  campaign: "the campaign's books",
  restricted: "the project gifts account (money given for named projects)",
  fund: "the Fund's own books",
} as const;
