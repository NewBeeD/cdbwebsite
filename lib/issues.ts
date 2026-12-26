/**
 * The public Issues list (plan, section 11: Report a problem), pure and unit-tested: kinds
 * and statuses in plain words, the ?village=&status= filters, and the admin's moderation
 * form. A report shows only once staff publish it, never with who reported it.
 */

import type { ProjectStatus } from "./design/status";
import type { Village } from "./places";

export const ISSUES_PATH = "/issues";

export const ISSUE_KINDS = ["road", "water", "light", "drain", "rubbish", "other"] as const;
export type IssueKind = (typeof ISSUE_KINDS)[number];

export function isIssueKind(value: unknown): value is IssueKind {
  return typeof value === "string" && (ISSUE_KINDS as readonly string[]).includes(value);
}

export const ISSUE_KIND_LABELS: Record<IssueKind, string> = {
  road: "Road, path or bridge",
  water: "Water supply",
  light: "Street light out",
  drain: "Drain or flooding",
  rubbish: "Rubbish or dumping",
  other: "Something else",
};

/** Short words for a card's heading. */
export const ISSUE_KIND_SHORT: Record<IssueKind, string> = {
  road: "Road",
  water: "Water",
  light: "Street light",
  drain: "Drain",
  rubbish: "Rubbish",
  other: "Other",
};

/** In the order a report usually moves through them. */
export const ISSUE_STATUSES = ["open", "passed_on", "being_fixed", "fixed", "closed"] as const;
export type IssueStatus = (typeof ISSUE_STATUSES)[number];

export function isIssueStatus(value: unknown): value is IssueStatus {
  return typeof value === "string" && (ISSUE_STATUSES as readonly string[]).includes(value);
}

export const ISSUE_STATUS_LABELS: Record<IssueStatus, string> = {
  open: "Reported",
  passed_on: "Passed to the authorities",
  being_fixed: "Being fixed",
  fixed: "Fixed",
  closed: "Closed",
};

export const ISSUE_STATUS_MEANINGS: Record<IssueStatus, string> = {
  open: "We have read it and checked it. Nothing has been done yet.",
  passed_on: "Sent to the people who can fix it. We say who, and keep asking.",
  being_fixed: "Work to fix it has started.",
  fixed: "Fixed. Tell us if it comes back.",
  closed: "Not being taken further. The reason is always shown.",
};

/**
 * The status plate each one reads like (StatusBadge's shapes): Reported = Idea's dashed
 * outline, Passed on = Advocating, Being fixed = In progress, Fixed = Completed, Closed =
 * On hold's stripes.
 */
export const ISSUE_STATUS_PLATES: Record<IssueStatus, ProjectStatus> = {
  open: "idea",
  passed_on: "advocating",
  being_fixed: "in-progress",
  fixed: "completed",
  closed: "on-hold",
};

/** Statuses whose public note is required: who it went to, or why it was closed. */
export const NOTE_NEEDED: readonly IssueStatus[] = ["passed_on", "closed"];

export const ISSUE_LIMITS = { place: 160, description: 2000, statusNote: 1000 } as const;

/** The anchor for one report on the list: /issues#issue-12. */
export function issueAnchor(number: number): string {
  return `issue-${number}`;
}

export function issueHref(number: number): string {
  return `${ISSUES_PATH}#${issueAnchor(number)}`;
}

// ---------------------------------------------------------------------------
// Filters
// ---------------------------------------------------------------------------

export type IssueFilters = { village?: Village; status?: IssueStatus };
export type IssueFilterKey = keyof IssueFilters;

const FILTER_VILLAGES: readonly Village[] = ["colihaut", "dublanc", "bioche"];

type SearchParams = Record<string, string | string[] | undefined>;

function first(v: string | string[] | undefined): string | undefined {
  const s = Array.isArray(v) ? v[0] : v;
  return s?.trim().toLowerCase() || undefined;
}

/** The URL writes statuses with hyphens ("passed-on"). */
export function issueStatusParam(status: IssueStatus): string {
  return status.replaceAll("_", "-");
}

/** Filters from the address bar. Anything unknown is ignored, so an old link still opens. */
export function parseIssueFilters(params: SearchParams): IssueFilters {
  const f: IssueFilters = {};
  const village = first(params.village);
  if (village && (FILTER_VILLAGES as readonly string[]).includes(village)) {
    f.village = village as Village;
  }
  const status = first(params.status)?.replaceAll("-", "_");
  if (isIssueStatus(status)) f.status = status;
  return f;
}

export function issuesHref(f: IssueFilters): string {
  const q = new URLSearchParams();
  if (f.village) q.set("village", f.village);
  if (f.status) q.set("status", issueStatusParam(f.status));
  const s = q.toString();
  return s ? `${ISSUES_PATH}?${s}` : ISSUES_PATH;
}

/** The filters with one changed (undefined clears it). */
export function withIssueFilter<K extends IssueFilterKey>(
  f: IssueFilters,
  key: K,
  value: IssueFilters[K] | undefined,
): IssueFilters {
  const next = { ...f };
  if (value === undefined) delete next[key];
  else next[key] = value;
  return next;
}

export function matchesIssueFilters(
  i: { village: Village; status: IssueStatus },
  f: IssueFilters,
): boolean {
  return (!f.village || i.village === f.village) && (!f.status || i.status === f.status);
}

/** How many reports have each status (every status, zero included). */
export function countIssuesByStatus(
  issues: readonly { status: IssueStatus }[],
): Record<IssueStatus, number> {
  const counts = Object.fromEntries(ISSUE_STATUSES.map((s) => [s, 0])) as Record<
    IssueStatus,
    number
  >;
  for (const i of issues) counts[i.status]++;
  return counts;
}

/**
 * The list's order: still to be dealt with first (Reported, Passed on, Being fixed), newest
 * report first within each; then Fixed and Closed, most recently changed first.
 */
export function sortIssues<
  T extends { status: IssueStatus; number: number; statusChangedAt: Date },
>(issues: readonly T[]): T[] {
  const done = (s: IssueStatus) => s === "fixed" || s === "closed";
  return [...issues].sort((a, b) => {
    const da = done(a.status);
    const db = done(b.status);
    if (da !== db) return da ? 1 : -1;
    if (da) return b.statusChangedAt.getTime() - a.statusChangedAt.getTime();
    return b.number - a.number;
  });
}

// ---------------------------------------------------------------------------
// The admin's moderation form
// ---------------------------------------------------------------------------

export type IssueModeration = {
  kind: IssueKind;
  place: string;
  description: string;
  status: IssueStatus;
  statusNote: string | null;
  published: boolean;
  photoPublic: boolean;
  projectId: string | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const PHOTO_CHECK_TEXT =
  "I have looked at the photo: it shows no one's face, no car number plate, no house number and nothing else private.";

/**
 * Staff tidy a report before it goes public (the reporter's own words may name a person or
 * a home), choose its status and say whether the photo may show. The village stays as
 * reported (the filters and village pages rely on it); delete and re-enter a wrong one.
 */
export function parseIssueModeration(
  form: FormData,
  hasPhoto: boolean,
): { ok: true; value: IssueModeration } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const str = (name: string) => {
    const v = form.get(name);
    return typeof v === "string" ? v.trim().replace(/\r\n?/g, "\n") : "";
  };

  const kind = str("kind");
  if (!isIssueKind(kind)) errors.kind = "Choose the kind of problem.";

  const place = str("place").replace(/\s+/g, " ");
  if (!place) errors.place = "Say where it is.";
  else if (place.length > ISSUE_LIMITS.place)
    errors.place = `Use ${ISSUE_LIMITS.place} characters or fewer.`;

  const description = str("description");
  if (!description) errors.description = "Describe the problem.";
  else if (description.length > ISSUE_LIMITS.description) {
    errors.description = `Use ${ISSUE_LIMITS.description} characters or fewer.`;
  }

  const status = str("status");
  if (!isIssueStatus(status)) errors.status = "Choose a status.";
  const statusNote = str("statusNote");
  if (statusNote.length > ISSUE_LIMITS.statusNote) {
    errors.statusNote = `Use ${ISSUE_LIMITS.statusNote} characters or fewer.`;
  } else if (isIssueStatus(status) && NOTE_NEEDED.includes(status) && !statusNote) {
    errors.statusNote =
      status === "passed_on"
        ? "Say who it was passed to, and when (like “Letter to Public Works, 12 Jan”)."
        : "Say why it is closed (like “Same as issue #4” or “Outside the constituency”).";
  }

  const published = form.get("published") === "on";
  const photoPublic = hasPhoto && form.get("photoPublic") === "on";
  if (photoPublic && !published) {
    errors.photoPublic =
      "A photo shows only on a published report. Publish it too, or untick this.";
  }
  if (photoPublic && form.get("photoChecked") !== "on") {
    errors.photoChecked = "Tick this to show the photo.";
  }

  const project = str("projectId");
  if (project && !UUID.test(project)) errors.projectId = "Choose a project from the list.";

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      kind: kind as IssueKind,
      place,
      description,
      status: status as IssueStatus,
      statusNote: statusNote || null,
      published,
      photoPublic,
      projectId: project || null,
    },
  };
}

/** A published report's photo: src + srcSet (/files/issues/<id>?w=), like photoSources(). */
export function issuePhotoSources(id: string): { src: string; srcSet: string; full: string } {
  const at = (w: number) => `/files/issues/${id}?w=${w}`;
  return { src: at(480), srcSet: `${at(480)} 480w, ${at(960)} 960w`, full: `/files/issues/${id}` };
}
