/** Dates shown on the site, in Dominica's time zone (the server runs in UTC). */

export const SITE_TIME_ZONE = "America/Dominica";

const dayMonthYear = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: SITE_TIME_ZONE,
});

const dayMonth = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: SITE_TIME_ZONE,
});

export function toDate(value: Date | string): Date {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) throw new Error(`Not a date: ${String(value)}`);
  return d;
}

/** "14 Dec 2026" */
export function formatDate(value: Date | string): string {
  return dayMonthYear.format(toDate(value));
}

/** "14 Dec" */
export function formatShortDate(value: Date | string): string {
  return dayMonth.format(toDate(value));
}

export type Freshness = "fresh" | "weathering" | "weathered";

const DAY = 24 * 60 * 60 * 1000;

/** A quiet site is worse than none: a page's date stamp weathers as it ages. */
export function freshness(updated: Date | string, now: Date | string): Freshness {
  const days = (toDate(now).getTime() - toDate(updated).getTime()) / DAY;
  if (days < 14) return "fresh";
  if (days < 45) return "weathering";
  return "weathered";
}

/** "3 weeks ago", "2 months ago": plain words for how long a page has been quiet. */
export function ageInWords(updated: Date | string, now: Date | string): string {
  const days = Math.max(0, Math.floor((toDate(now).getTime() - toDate(updated).getTime()) / DAY));
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`;
  if (days < 730) return `${Math.floor(days / 30)} months ago`;
  return `${Math.floor(days / 365)} years ago`;
}
