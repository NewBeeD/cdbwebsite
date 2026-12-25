/**
 * The promise tracker's rules (Prompt 7.2; plan, section 6: "What I said vs. what's
 * happened"), pure and unit-tested: statuses and their words, the tracker's URL filters,
 * how a promise's history reads in public, and what the admin forms accept. The database
 * checks the same limits (migration *_promises). Reads and writes: promises.server.ts.
 */

import type { ProjectStatus } from "./design/status";
import { field, isUuid, slugify, SLUG, type Parsed } from "./content-admin";
import { isPlanSlug, type PlanSlug } from "./manifesto";
import { dominicaToday, parseDay } from "./money-entry";
import { VILLAGE_LABELS, type Village } from "./places";

export const PROMISES_PATH = "/plan/promises";
export const PAST_PROMISES_PATH = "/plan/promises/past";

/** The statuses, in the order the tracker lists them (live work first, Changed last). */
export const PROMISE_STATUSES = [
  "working_on_it",
  "advocating",
  "done",
  "not_started",
  "changed",
] as const;

export type PromiseStatus = (typeof PROMISE_STATUSES)[number];

export function isPromiseStatus(value: unknown): value is PromiseStatus {
  return typeof value === "string" && (PROMISE_STATUSES as readonly string[]).includes(value);
}

export const PROMISE_STATUS_LABELS: Record<PromiseStatus, string> = {
  not_started: "Not started",
  working_on_it: "Working on it",
  advocating: "Advocating",
  done: "Done",
  changed: "Changed",
};

/** One plain sentence per status, for the key on the tracker. */
export const PROMISE_STATUS_MEANINGS: Record<PromiseStatus, string> = {
  not_started: "Promised, and no work has started yet.",
  working_on_it: "Work has started. The linked project shows how far it has got.",
  advocating: "Only government can deliver this. We keep pressing for it.",
  done: "Delivered.",
  changed: "The promise changed or was dropped. The reason is always shown.",
};

/**
 * The status plate each promise status borrows from the project statuses, so a promise
 * and its project read the same way (shape and icon, never colour alone).
 */
export const PROMISE_STATUS_PLATES: Record<PromiseStatus, ProjectStatus> = {
  not_started: "idea",
  working_on_it: "in-progress",
  advocating: "advocating",
  done: "completed",
  changed: "on-hold",
};

/** Sizes, matched by the database's checks. */
export const PROMISE_LIMITS = {
  title: 200,
  detail: 1000,
  reason: 1000,
  slug: 80,
  pastTitle: 300,
  saidBy: 120,
  sourceLabel: 200,
  sourceUrl: 500,
  note: 1000,
} as const;

/**
 * Left open in the manifesto's "Our four communities", shown as a To do beside each
 * village's promises until it is filled in (then add the promises and remove the line).
 */
export const PROMISE_GAPS: Partial<Record<Village, string>> = {
  dublanc: "Any other local needs in Dublanc, such as roads or buildings.",
  bioche: "Any other local needs, such as roads or buildings.",
};

// ---------------------------------------------------------------------------
// The tracker's filters (in the URL, so a filtered list can be shared)
// ---------------------------------------------------------------------------

export type PromiseFilters = { village?: Village; plan?: PlanSlug; status?: PromiseStatus };
export type PromiseFilterKey = keyof PromiseFilters;

const FILTER_VILLAGES: readonly Village[] = ["colihaut", "dublanc", "bioche"];

/** The URL writes statuses with hyphens ("working-on-it"). */
export function promiseStatusParam(status: PromiseStatus): string {
  return status.replaceAll("_", "-");
}

type SearchParams = Record<string, string | string[] | undefined>;

function first(v: string | string[] | undefined): string | undefined {
  const s = Array.isArray(v) ? v[0] : v;
  return s?.trim().toLowerCase() || undefined;
}

/** Filters from the address bar. Anything unknown is ignored, so an old link still opens. */
export function parsePromiseFilters(params: SearchParams): PromiseFilters {
  const f: PromiseFilters = {};
  const village = first(params.village);
  if (village && (FILTER_VILLAGES as readonly string[]).includes(village)) {
    f.village = village as Village;
  }
  const plan = first(params.plan);
  if (plan && isPlanSlug(plan)) f.plan = plan;
  const status = first(params.status)?.replaceAll("-", "_");
  if (isPromiseStatus(status)) f.status = status;
  return f;
}

/** A tracker link with these filters, always in the same order. */
export function promisesHref(f: PromiseFilters): string {
  const q = new URLSearchParams();
  if (f.village) q.set("village", f.village);
  if (f.plan) q.set("plan", f.plan);
  if (f.status) q.set("status", promiseStatusParam(f.status));
  const s = q.toString();
  return s ? `${PROMISES_PATH}?${s}` : PROMISES_PATH;
}

export function withPromiseFilter<K extends PromiseFilterKey>(
  f: PromiseFilters,
  key: K,
  value: PromiseFilters[K] | undefined,
): PromiseFilters {
  const next = { ...f };
  if (value === undefined) delete next[key];
  else next[key] = value;
  return next;
}

export function hasPromiseFilters(f: PromiseFilters): boolean {
  return Boolean(f.village || f.plan || f.status);
}

export type FilterablePromise = {
  villages: readonly Village[];
  planSlug: string | null;
  status: PromiseStatus;
};

/** A promise with no village is for the whole constituency, so it is in every village. */
export function promiseIsFor(p: { villages: readonly Village[] }, village: Village): boolean {
  return p.villages.length === 0 || p.villages.includes(village);
}

export function matchesPromiseFilters(p: FilterablePromise, f: PromiseFilters): boolean {
  if (f.village && !promiseIsFor(p, f.village)) return false;
  if (f.plan && p.planSlug !== f.plan) return false;
  if (f.status && p.status !== f.status) return false;
  return true;
}

/** How many promises each choice of `key` would show, with the other filters as they are. */
export function countPromisesBy<K extends PromiseFilterKey>(
  promises: readonly FilterablePromise[],
  f: PromiseFilters,
  key: K,
  options: readonly NonNullable<PromiseFilters[K]>[],
): Map<NonNullable<PromiseFilters[K]>, number> {
  const others = withPromiseFilter(f, key, undefined);
  const counts = new Map<NonNullable<PromiseFilters[K]>, number>();
  for (const o of options) {
    const g = withPromiseFilter(others, key, o);
    counts.set(o, promises.filter((p) => matchesPromiseFilters(p, g)).length);
  }
  return counts;
}

/** Live work first, then by the manifesto's order. */
export function sortPromises<T extends { status: PromiseStatus; position: number; title: string }>(
  promises: readonly T[],
): T[] {
  const rank = (s: PromiseStatus) => PROMISE_STATUSES.indexOf(s);
  return [...promises].sort(
    (a, b) =>
      rank(a.status) - rank(b.status) || a.position - b.position || a.title.localeCompare(b.title),
  );
}

/** "Colihaut", "Dublanc (Syndicate)", "Whole constituency". */
export function promisePlace(p: { villages: readonly Village[]; syndicate: boolean }): string {
  if (p.villages.length === 0) return "Whole constituency";
  return p.villages
    .map((v) => (v === "dublanc" && p.syndicate ? "Syndicate" : VILLAGE_LABELS[v]))
    .join(", ");
}

// ---------------------------------------------------------------------------
// A village's promises, as its page lists them
// ---------------------------------------------------------------------------

export type PromiseGroup<T> = { key: string; heading: string; syndicate: boolean; promises: T[] };

/**
 * One village's promises in the manifesto's order, grouped the way "Our four communities"
 * words them: Dublanc's page has its own group, then Syndicate's (every promise in it a
 * Syndicate commitment); promises for the whole constituency come last.
 */
export function groupForVillage<
  T extends { villages: readonly Village[]; syndicate: boolean; position: number; title: string },
>(promises: readonly T[], village: Village): PromiseGroup<T>[] {
  const mine = promises
    .filter((p) => p.villages.includes(village))
    .sort((a, b) => a.position - b.position || a.title.localeCompare(b.title));
  const wide = promises
    .filter((p) => p.villages.length === 0)
    .sort((a, b) => a.position - b.position || a.title.localeCompare(b.title));
  const groups: PromiseGroup<T>[] = [];
  if (village === "dublanc") {
    groups.push({
      key: "dublanc",
      heading: "What we will do in Dublanc",
      syndicate: false,
      promises: mine.filter((p) => !p.syndicate),
    });
    groups.push({
      key: "syndicate",
      heading: "What we will do in Syndicate",
      syndicate: true,
      promises: mine.filter((p) => p.syndicate),
    });
  } else {
    groups.push({
      key: village,
      heading: "What we will do here",
      syndicate: false,
      promises: mine,
    });
  }
  groups.push({
    key: "constituency",
    heading: "For the whole constituency",
    syndicate: false,
    promises: wide,
  });
  return groups.filter((g) => g.promises.length > 0);
}

// ---------------------------------------------------------------------------
// History: what changed, in plain words
// ---------------------------------------------------------------------------

/** A promise as the database recorded it after one change (promise_changes). */
export type PromiseSnapshot = {
  changedAt: Date;
  status: PromiseStatus;
  reason: string | null;
  title: string;
  detail: string | null;
};

export type HistoryLine = { at: Date; lines: string[] };

/**
 * The history, newest first, each entry saying what changed since the one before: added,
 * a status move (with its reason), a new reason, new wording. Built from the snapshots, so
 * nothing can be left out.
 */
export function historyLines(snapshots: readonly PromiseSnapshot[]): HistoryLine[] {
  const ordered = [...snapshots].sort((a, b) => a.changedAt.getTime() - b.changedAt.getTime());
  const out: HistoryLine[] = [];
  ordered.forEach((s, i) => {
    const prev = ordered[i - 1];
    const lines: string[] = [];
    if (!prev) {
      lines.push(`Added to the tracker: ${PROMISE_STATUS_LABELS[s.status]}.`);
      if (s.reason) lines.push(s.reason);
    } else {
      if (s.status !== prev.status) {
        lines.push(`${PROMISE_STATUS_LABELS[prev.status]} → ${PROMISE_STATUS_LABELS[s.status]}.`);
        if (s.reason) lines.push(s.reason);
      } else if (s.reason !== prev.reason) {
        lines.push(s.reason ? `Note: ${s.reason}` : "Note removed.");
      }
      if (s.title !== prev.title) lines.push(`Wording changed. Before: “${prev.title}”`);
      if (s.detail !== prev.detail) {
        lines.push(prev.detail ? `Details changed. Before: “${prev.detail}”` : "Details added.");
      }
    }
    if (lines.length > 0) out.push({ at: s.changedAt, lines });
  });
  return out.reverse();
}

// ---------------------------------------------------------------------------
// Admin forms
// ---------------------------------------------------------------------------

function oneLine(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function villagesFrom(form: FormData): Village[] {
  const chosen = new Set(form.getAll("villages").filter((v) => typeof v === "string"));
  return FILTER_VILLAGES.filter((v) => chosen.has(v));
}

export type PromiseInput = {
  slug: string;
  title: string;
  detail: string | null;
  planSlug: PlanSlug | null;
  villages: Village[];
  syndicate: boolean;
  projectId: string | null;
  status: PromiseStatus;
  reason: string | null;
  position: number;
};

/**
 * The promise form. A new promise gets its slug from its title when none is given; an
 * existing one keeps its slug (links to it never break). Changed needs a reason.
 */
export function parsePromise(
  form: FormData,
  ctx: { existingSlug?: string; projectIds: ReadonlySet<string> },
): Parsed<PromiseInput> {
  const errors: Record<string, string> = {};

  const title = oneLine(field(form, "title"));
  if (!title) errors.title = "Write the promise, as the manifesto words it.";
  else if (title.length > PROMISE_LIMITS.title)
    errors.title = `Use ${PROMISE_LIMITS.title} characters or fewer.`;

  const detail = field(form, "detail");
  if (detail.length > PROMISE_LIMITS.detail) {
    errors.detail = `Keep it under ${PROMISE_LIMITS.detail} characters (it is ${detail.length} now).`;
  }

  let slug = ctx.existingSlug ?? "";
  if (!ctx.existingSlug) {
    const raw = field(form, "slug").toLowerCase();
    slug = raw || slugify(title, PROMISE_LIMITS.slug);
    if (!slug || !SLUG.test(slug) || slug.length > PROMISE_LIMITS.slug) {
      errors.slug = "Use lower-case letters, numbers and hyphens, like “bioche-basketball-court”.";
    }
  }

  const rawPlan = field(form, "plan");
  const planSlug = rawPlan === "" || rawPlan === "none" ? null : rawPlan;
  if (planSlug !== null && !isPlanSlug(planSlug)) errors.plan = "Choose a plan from the list.";

  const villages = villagesFrom(form);
  const syndicate = form.get("syndicate") === "on";
  if (syndicate && !villages.includes("dublanc")) {
    errors.syndicate =
      "A Syndicate commitment needs Dublanc ticked (Syndicate is part of Dublanc).";
  }

  const rawProject = field(form, "projectId");
  const projectId = rawProject === "" || rawProject === "none" ? null : rawProject;
  if (projectId !== null && (!isUuid(projectId) || !ctx.projectIds.has(projectId))) {
    errors.projectId = "Choose a project from the list.";
  }

  const rawStatus = field(form, "status");
  const status = isPromiseStatus(rawStatus) ? rawStatus : null;
  if (!status) errors.status = "Choose a status.";

  const reason = field(form, "reason");
  if (reason.length > PROMISE_LIMITS.reason) {
    errors.reason = `Keep it under ${PROMISE_LIMITS.reason} characters (it is ${reason.length} now).`;
  } else if (status === "changed" && !reason) {
    errors.reason = "Say why the promise changed. The reason is shown in public, always.";
  }

  const rawPosition = field(form, "position");
  const position = rawPosition === "" ? 0 : Number(rawPosition);
  if (!Number.isInteger(position) || position < 0 || position > 10_000) {
    errors.position = "Use a whole number from 0 (first) up.";
  }

  if (Object.keys(errors).length > 0 || !status) return { ok: false, errors };
  return {
    ok: true,
    value: {
      slug,
      title,
      detail: detail || null,
      planSlug: planSlug as PlanSlug | null,
      villages,
      syndicate,
      projectId,
      status,
      reason: reason || null,
      position,
    },
  };
}

export type PastPromiseInput = {
  title: string;
  saidBy: string;
  saidOn: string;
  villages: Village[];
  sourceUrl: string | null;
  sourceDocumentId: string | null;
  sourceLabel: string;
  note: string | null;
};

/** A web link people can open: http(s), no spaces. */
export function parseSourceUrl(raw: string): string | null {
  const v = raw.trim();
  if (!v || /\s/.test(v) || v.length > PROMISE_LIMITS.sourceUrl) return null;
  try {
    const url = new URL(v);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/**
 * A past government promise. Only with a date (not in the future) and a source: a web
 * link, or one of the site's public documents. No source, no entry.
 */
export function parsePastPromise(
  form: FormData,
  ctx: { documentIds: ReadonlySet<string>; today?: string },
): Parsed<PastPromiseInput> {
  const errors: Record<string, string> = {};
  const today = ctx.today ?? dominicaToday();

  const title = oneLine(field(form, "title"));
  if (!title) errors.title = "Write what was promised, as the source words it.";
  else if (title.length > PROMISE_LIMITS.pastTitle)
    errors.title = `Use ${PROMISE_LIMITS.pastTitle} characters or fewer.`;

  const saidBy = oneLine(field(form, "saidBy"));
  if (!saidBy) errors.saidBy = "Say who made the promise, as an office or body.";
  else if (saidBy.length > PROMISE_LIMITS.saidBy)
    errors.saidBy = `Use ${PROMISE_LIMITS.saidBy} characters or fewer.`;

  const saidOn = parseDay(field(form, "saidOn"));
  if (!saidOn) errors.saidOn = "Give the date it was said, from the source.";
  else if (saidOn > today) errors.saidOn = "The date can't be in the future.";
  else if (saidOn < "1950-01-01") errors.saidOn = "Check the year.";

  const rawUrl = field(form, "sourceUrl");
  const sourceUrl = rawUrl ? parseSourceUrl(rawUrl) : null;
  if (rawUrl && !sourceUrl) errors.sourceUrl = "Paste the whole link, starting with https://.";

  const rawDoc = field(form, "sourceDocumentId");
  const sourceDocumentId = rawDoc === "" || rawDoc === "none" ? null : rawDoc;
  if (sourceDocumentId !== null && !ctx.documentIds.has(sourceDocumentId)) {
    errors.sourceDocumentId = "Choose one of the public documents in the list.";
  }
  if (!rawUrl && sourceDocumentId === null) {
    errors.sourceUrl = "Add a source: a web link, or a public document below. No source, no entry.";
  }

  const sourceLabel = oneLine(field(form, "sourceLabel"));
  if (!sourceLabel) errors.sourceLabel = "Name the source, like “Budget address 2019, page 12”.";
  else if (sourceLabel.length > PROMISE_LIMITS.sourceLabel)
    errors.sourceLabel = `Use ${PROMISE_LIMITS.sourceLabel} characters or fewer.`;

  const note = field(form, "note");
  if (note.length > PROMISE_LIMITS.note) {
    errors.note = `Keep it under ${PROMISE_LIMITS.note} characters (it is ${note.length} now).`;
  }

  if (Object.keys(errors).length > 0 || !saidOn) return { ok: false, errors };
  return {
    ok: true,
    value: {
      title,
      saidBy,
      saidOn,
      villages: villagesFrom(form),
      sourceUrl,
      sourceDocumentId,
      sourceLabel,
      note: note || null,
    },
  };
}
