/**
 * The events list's pure rules (plan, section 7): event type names, where an event is in
 * words, and which events are still to come. Database reads live in events.server.ts.
 */

import { VILLAGE_LABELS, type Village } from "./places";

export const EVENTS_PATH = "/events";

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

/** The event's own spot on the events page, for share links and calendar files. */
export function eventAnchor(slug: string): string {
  return `event-${slug}`;
}

export function eventPath(slug: string): string {
  return `${EVENTS_PATH}#${eventAnchor(slug)}`;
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
