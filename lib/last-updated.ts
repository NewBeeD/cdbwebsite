/**
 * "Last updated" for a page means the latest change to the public data that page shows.
 * Each source below is one SQL expression giving that source's newest public change;
 * private or unapproved rows never count (a pending entry must not freshen a public page).
 */

export const PAGE_DATA_SOURCES = {
  projects: `SELECT max(updated_at) FROM projects`,
  milestones: `SELECT max(updated_at) FROM milestones`,
  advocacy: `SELECT max(created_at) FROM advocacy_actions`,
  money: `SELECT max(approved_at) FROM transactions WHERE status = 'approved'`,
  reconciliations: `SELECT max(checked_at) FROM reconciliations`,
  updates: `SELECT max(updated_at) FROM updates WHERE status = 'published'`,
  events: `SELECT max(updated_at) FROM events WHERE approved`,
  reports: `SELECT max(approved_at) FROM documents WHERE report_month IS NOT NULL AND is_public`,
  /** The promise tracker: promises and their history. */
  promises: `SELECT GREATEST((SELECT max(updated_at) FROM promises), (SELECT max(changed_at) FROM promise_changes))`,
  /** The record of past government promises. */
  pastPromises: `SELECT max(updated_at) FROM past_promises`,
  /** The public Issues list: published reports only. */
  issues: `SELECT max(updated_at) FROM issues WHERE published`,
  /** The emergency page: its items, and the emergency switch and message (once saved by someone). */
  emergency: `SELECT GREATEST((SELECT max(updated_at) FROM emergency_items), (SELECT max(updated_at) FROM site_settings WHERE updated_by IS NOT NULL))`,
} as const;

export type PageDataSource = keyof typeof PAGE_DATA_SOURCES;

/** The sources behind the home page, which shows a little of everything. */
export const HOME_SOURCES: readonly PageDataSource[] = [
  "projects",
  "milestones",
  "advocacy",
  "money",
  "reconciliations",
  "updates",
  "events",
];

/**
 * One query for the newest change across `sources` (GREATEST skips NULLs; all-NULL gives
 * NULL). Built only from the fixed SQL above, never from input.
 */
export function latestChangeSql(sources: readonly PageDataSource[]): string {
  const unique = [...new Set(sources)];
  if (unique.length === 0) throw new Error("latestChangeSql needs at least one source");
  const parts = unique.map((s) => {
    const sql = PAGE_DATA_SOURCES[s];
    if (!sql) throw new Error(`Unknown page data source: ${String(s)}`);
    return `(${sql})`;
  });
  return `SELECT GREATEST(${parts.join(", ")}) AS latest`;
}

/** The newest of several dates (e.g. database data and a page's own written copy). */
export function newestDate(...dates: (Date | null | undefined)[]): Date | null {
  let newest: Date | null = null;
  for (const d of dates) {
    if (d && (!newest || d.getTime() > newest.getTime())) newest = d;
  }
  return newest;
}
