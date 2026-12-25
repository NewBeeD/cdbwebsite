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

/**
 * A Date from a Date or a string. A date-only string ("2026-12-21") means that day in
 * Dominica, taken at noon local time (UTC-4, no daylight saving), never UTC midnight,
 * which would be the evening before here.
 */
export function toDate(value: Date | string): Date {
  const d =
    value instanceof Date
      ? value
      : new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00-04:00` : value);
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

const timeOfDay = new Intl.DateTimeFormat("en-GB", {
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: SITE_TIME_ZONE,
});

/** "2:15 pm", in Dominica time. */
export function formatTime(value: Date | string): string {
  return timeOfDay.format(toDate(value));
}

const weekdayDayMonth = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: SITE_TIME_ZONE,
});

/** "Saturday 2 January": a day heading in a calendar that already names the year. */
export function formatWeekdayDay(value: Date | string): string {
  return weekdayDayMonth.format(toDate(value)).replace(",", "");
}

/** "2:15 pm, 14 Dec 2026", in Dominica time: for notices where the hour matters. */
export function formatDateTime(value: Date | string): string {
  const d = toDate(value);
  return `${timeOfDay.format(d)}, ${dayMonthYear.format(d)}`;
}

const weekdayDate = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: SITE_TIME_ZONE,
});

const localDay = new Intl.DateTimeFormat("en-CA", { timeZone: SITE_TIME_ZONE });

/**
 * When an event happens, in Dominica time: "Saturday 2 January 2027, 8:00 am to 2:00 pm".
 * An end on a later day gets its own date.
 */
export function formatEventWhen(start: Date | string, end?: Date | string | null): string {
  const s = toDate(start);
  const from = `${longDate(s)}, ${timeOfDay.format(s)}`;
  if (!end) return from;
  const e = toDate(end);
  if (e.getTime() <= s.getTime()) return from;
  const sameDay = localDay.format(s) === localDay.format(e);
  return sameDay
    ? `${from} to ${timeOfDay.format(e)}`
    : `${from} to ${longDate(e)}, ${timeOfDay.format(e)}`;
}

/** "Saturday 2 January 2027" (ICU puts a comma after the weekday; we don't). */
function longDate(d: Date): string {
  return weekdayDate.format(d).replace(",", "");
}

/**
 * A database DATE column (Prisma gives UTC midnight) as "YYYY-MM-DD", the calendar day it
 * stores. Pass this, not the Date, to the formatters: UTC midnight is the evening before
 * in Dominica, so the raw Date would show a day early.
 */
export function dbDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}
