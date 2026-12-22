import { describe, expect, it } from "vitest";
import { eventFacts, eventPath, eventWhere, isStillAhead, splitEvents } from "./events";

const now = new Date("2026-12-22T16:00:00Z");
const at = (iso: string) => new Date(iso);

describe("eventWhere", () => {
  it("names the village only when the place doesn't", () => {
    expect(eventWhere("Bioche basketball court", "bioche")).toBe("Bioche basketball court");
    expect(eventWhere("The jetty", "colihaut")).toBe("The jetty, Colihaut");
    expect(eventWhere("Roseau", null)).toBe("Roseau");
  });
});

describe("splitEvents", () => {
  const events = [
    { slug: "later", startsAt: at("2026-12-30T12:00:00Z"), endsAt: null },
    { slug: "soon", startsAt: at("2026-12-23T12:00:00Z"), endsAt: null },
    { slug: "on-now", startsAt: at("2026-12-22T14:00:00Z"), endsAt: at("2026-12-22T18:00:00Z") },
    { slug: "old", startsAt: at("2026-11-01T12:00:00Z"), endsAt: null },
    { slug: "yesterday", startsAt: at("2026-12-21T12:00:00Z"), endsAt: at("2026-12-21T14:00:00Z") },
  ];

  it("keeps an event on the upcoming list until it ends, soonest first", () => {
    const { upcoming, past } = splitEvents(events, now);
    expect(upcoming.map((e) => e.slug)).toEqual(["on-now", "soon", "later"]);
    expect(past.map((e) => e.slug)).toEqual(["yesterday", "old"]);
  });

  it("treats an event with no end time as over once it starts", () => {
    expect(isStillAhead({ startsAt: at("2026-12-22T15:59:00Z"), endsAt: null }, now)).toBe(false);
    expect(isStillAhead({ startsAt: at("2026-12-22T16:01:00Z"), endsAt: null }, now)).toBe(true);
  });
});

describe("small helpers", () => {
  it("says who it's for and whether it's free", () => {
    expect(eventFacts({ audience: "Everyone", isFree: true })).toBe("For: Everyone · Free");
    expect(eventFacts({ audience: null, isFree: false })).toBe("Not free");
  });

  it("points at the event's spot on the events page", () => {
    expect(eventPath("day-of-service")).toBe("/events#event-day-of-service");
  });
});
