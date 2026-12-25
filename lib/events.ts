/**
 * The events calendar's pure rules (plan, section 7): event type names, where and when an
 * event is in words, which events are still to come, the views and filters in the URL
 * (?view=list|month|year&month=&year=&village=&type=), and the month grid and year plan.
 * Database reads live in events.server.ts; "Submit your event" in event-submit.ts.
 */

import { formatEventWhen } from "./dates";
import { VILLAGE_LABELS, type Village } from "./places";

export const EVENTS_PATH = "/events";
/** "Submit your event" (a page, so no event may have the slug "submit": DB check too). */
export const SUBMIT_EVENT_PATH = "/events/submit";

/** "Submit your event" field sizes (the database checks the same). Here, not in
 * event-submit.ts, so the form in the browser doesn't pull in the parsing code. */
export const SUBMIT_LIMITS = { name: 100, contact: 254, note: 1000 } as const;

/** The sender ticks this before sending: the details are theirs to share. */
export const SUBMIT_PERMISSION_TEXT =
  "I am part of the group running this event, or I have their permission to send it in. Anyone named as the contact person has agreed to be shown on the website.";

export type EventType =
  | "sport"
  | "youth"
  | "elders"
  | "church"
  | "market"
  | "training"
  | "clean_up"
  | "day_of_service"
  | "meeting"
  | "cultural"
  | "other";

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  sport: "Sport",
  youth: "Youth",
  elders: "Elders",
  church: "Church and youth ministry",
  market: "Market day",
  training: "Training",
  clean_up: "Clean-up",
  day_of_service: "Day of service",
  meeting: "Meeting",
  cultural: "Culture",
  other: "Community",
};

/**
 * Where, in words. "Bioche basketball court, Bioche" says Bioche twice, so the village is
 * added only when the place doesn't already name it.
 */
export function eventWhere(place: string, village: Village | null): string {
  const name = village ? VILLAGE_LABELS[village] : null;
  return name && !place.toLowerCase().includes(name.toLowerCase()) ? `${place}, ${name}` : place;
}

/** An event's spot in a list, for in-page links. */
export function eventAnchor(slug: string): string {
  return `event-${slug}`;
}

/** The event's own page: share links, calendar files and every list link here. */
export function eventPath(slug: string): string {
  return `${EVENTS_PATH}/${encodeURIComponent(slug)}`;
}

/**
 * A map search for the place, in Dominica: a plain link (no map loads on our pages), which
 * opens the phone's map app.
 */
export function eventMapUrl(place: string, village: Village | null): string {
  const query = `${eventWhere(place, village)}, Dominica`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/** An event is still to come until it ends (or, with no end time, until it starts). */
export function isStillAhead(event: { startsAt: Date; endsAt: Date | null }, now: Date): boolean {
  return (event.endsAt ?? event.startsAt).getTime() > now.getTime();
}

/**
 * Split a list into upcoming (soonest first) and past (most recent first). The lists are
 * cached for a minute or so, so the split is made again at request time.
 */
export function splitEvents<T extends { startsAt: Date; endsAt: Date | null }>(
  events: readonly T[],
  now: Date,
): { upcoming: T[]; past: T[] } {
  const upcoming = events
    .filter((e) => isStillAhead(e, now))
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const past = events
    .filter((e) => !isStillAhead(e, now))
    .sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime());
  return { upcoming, past };
}

/** "For: Youths 12-18 · Free" */
export function eventFacts(event: { audience: string | null; isFree: boolean }): string {
  return [event.audience ? `For: ${event.audience}` : null, event.isFree ? "Free" : "Not free"]
    .filter(Boolean)
    .join(" · ");
}

// ---------------------------------------------------------------------------
// Days and months in Dominica time
// ---------------------------------------------------------------------------

/** Dominica keeps Atlantic Standard Time all year (UTC-4, no summer time). */
const OFFSET_MS = 4 * 60 * 60 * 1000;

/** "YYYY-MM-DD": the day an instant falls on in Dominica. */
export function dominicaDay(at: Date): string {
  return new Date(at.getTime() - OFFSET_MS).toISOString().slice(0, 10);
}

/** "YYYY-MM": the month an instant falls on in Dominica. */
export function dominicaMonth(at: Date): string {
  return dominicaDay(at).slice(0, 7);
}

/** Midnight at the start of a Dominica day ("YYYY-MM-DD") as an instant. */
function dayStart(day: string): Date {
  return new Date(`${day}T00:00:00-04:00`);
}

const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;
/** The years the calendar opens: plenty either side, and no silly ranges. */
export const CALENDAR_YEARS = { min: 2024, max: 2040 } as const;

export function isMonth(value: string): boolean {
  const m = MONTH.exec(value);
  return Boolean(m) && isCalendarYear(Number(m![1]));
}

export function isCalendarYear(year: number): boolean {
  return Number.isInteger(year) && year >= CALENDAR_YEARS.min && year <= CALENDAR_YEARS.max;
}

/** The month before or after, "YYYY-MM". */
export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split("-").map(Number);
  const index = y * 12 + (m - 1) + by;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/** A month from its first instant (inclusive) to the next month's (exclusive). */
export function monthRange(month: string): { from: Date; to: Date } {
  return { from: dayStart(`${month}-01`), to: dayStart(`${shiftMonth(month, 1)}-01`) };
}

export function yearRange(year: number): { from: Date; to: Date } {
  return { from: dayStart(`${year}-01-01`), to: dayStart(`${year + 1}-01-01`) };
}

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/** "January 2027" */
export function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

/** Weeks start on Sunday, as on calendars in Dominica. */
export const WEEKDAYS = [
  { short: "Sun", long: "Sunday" },
  { short: "Mon", long: "Monday" },
  { short: "Tue", long: "Tuesday" },
  { short: "Wed", long: "Wednesday" },
  { short: "Thu", long: "Thursday" },
  { short: "Fri", long: "Friday" },
  { short: "Sat", long: "Saturday" },
] as const;

/**
 * The month as weeks of seven days, Sunday first. Days outside the month are null, so the
 * grid lines up under the weekday names.
 */
export function monthGrid(month: string): (string | null)[][] {
  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = Array.from({ length: first }, () => null);
  for (let d = 1; d <= days; d++) cells.push(`${month}-${String(d).padStart(2, "0")}`);
  while (cells.length % 7) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** Events by the Dominica day they start on, soonest first within a day. */
export function groupByDay<T extends { startsAt: Date }>(events: readonly T[]): Map<string, T[]> {
  const byDay = new Map<string, T[]>();
  for (const e of [...events].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())) {
    const day = dominicaDay(e.startsAt);
    byDay.set(day, [...(byDay.get(day) ?? []), e]);
  }
  return new Map([...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)));
}

/** The year plan: twelve months, each with its events in date order (empty months too). */
export function groupByMonth<T extends { startsAt: Date }>(
  events: readonly T[],
  year: number,
): { month: string; events: T[] }[] {
  return MONTH_NAMES.map((_, i) => {
    const month = `${year}-${String(i + 1).padStart(2, "0")}`;
    return {
      month,
      events: events
        .filter((e) => dominicaMonth(e.startsAt) === month)
        .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime()),
    };
  });
}

/**
 * When, in words. A planned event whose day may still move says so instead of giving a
 * time people might trust: "March 2027, date to be confirmed".
 */
export function eventWhenText(event: {
  startsAt: Date;
  endsAt: Date | null;
  dateToConfirm: boolean;
}): string {
  if (event.dateToConfirm)
    return `${monthLabel(dominicaMonth(event.startsAt))}, date to be confirmed`;
  return formatEventWhen(event.startsAt, event.endsAt);
}

// ---------------------------------------------------------------------------
// Views and filters in the URL
// ---------------------------------------------------------------------------

export const EVENT_VIEWS = ["list", "month", "year"] as const;
export type EventView = (typeof EVENT_VIEWS)[number];

export const EVENT_VIEW_LABELS: Record<EventView, string> = {
  list: "List",
  month: "Month",
  year: "Year plan",
};

export const EVENT_TYPES = Object.keys(EVENT_TYPE_LABELS) as EventType[];

/** `month` only with the month view, `year` only with the year view. */
export type EventFilters = {
  view: EventView;
  month?: string;
  year?: number;
  village?: Village;
  type?: EventType;
};

type SearchParams = Record<string, string | string[] | undefined>;

const FILTER_VILLAGES: readonly Village[] = ["colihaut", "dublanc", "bioche"];

function first(v: string | string[] | undefined): string | undefined {
  const s = Array.isArray(v) ? v[0] : v;
  return s?.trim().toLowerCase() || undefined;
}

/** Filters from the address bar. Anything unknown is ignored, so an old link still opens. */
export function parseEventFilters(params: SearchParams): EventFilters {
  const viewRaw = first(params.view);
  const f: EventFilters = {
    view: (EVENT_VIEWS as readonly string[]).includes(viewRaw ?? "")
      ? (viewRaw as EventView)
      : "list",
  };
  const month = first(params.month);
  if (f.view === "month" && month && isMonth(month)) f.month = month;
  const year = first(params.year);
  if (f.view === "year" && year && /^\d{4}$/.test(year) && isCalendarYear(Number(year))) {
    f.year = Number(year);
  }
  const village = first(params.village);
  if (village && (FILTER_VILLAGES as readonly string[]).includes(village)) {
    f.village = village as Village;
  }
  const type = first(params.type);
  if (type && (EVENT_TYPES as readonly string[]).includes(type)) f.type = type as EventType;
  return f;
}

/** A calendar link with these filters, always in the same order (the list needs no ?view). */
export function eventsHref(f: EventFilters): string {
  const q = new URLSearchParams();
  if (f.view !== "list") q.set("view", f.view);
  if (f.view === "month" && f.month) q.set("month", f.month);
  if (f.view === "year" && f.year) q.set("year", String(f.year));
  if (f.village) q.set("village", f.village);
  if (f.type) q.set("type", f.type);
  const s = q.toString();
  return s ? `${EVENTS_PATH}?${s}` : EVENTS_PATH;
}

export function hasEventFilters(f: EventFilters): boolean {
  return Boolean(f.village || f.type);
}

/**
 * Does the event match? An event for the whole constituency (no village) shows under
 * every village.
 */
export function matchesEventFilters(
  event: { village: Village | null; type: EventType },
  f: Pick<EventFilters, "village" | "type">,
): boolean {
  if (f.village && event.village !== null && event.village !== f.village) return false;
  if (f.type && event.type !== f.type) return false;
  return true;
}

/** "in Bioche", "about sport": the filters in words, for the count line. */
export function describeEventFilters(f: Pick<EventFilters, "village" | "type">): string {
  const parts: string[] = [];
  if (f.type) parts.push(`of the kind “${EVENT_TYPE_LABELS[f.type]}”`);
  if (f.village) {
    parts.push(
      f.village === "dublanc"
        ? "in Dublanc and Syndicate (or all three villages)"
        : `in ${VILLAGE_LABELS[f.village]} (or all three villages)`,
    );
  }
  return parts.join(", ");
}
