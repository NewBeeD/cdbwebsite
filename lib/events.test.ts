import { describe, expect, it } from "vitest";
import {
  dominicaDay,
  eventFacts,
  eventMapUrl,
  eventPath,
  eventsHref,
  eventWhenText,
  eventWhere,
  groupByDay,
  groupByMonth,
  isStillAhead,
  matchesEventFilters,
  monthGrid,
  monthLabel,
  monthRange,
  parseEventFilters,
  shiftMonth,
  splitEvents,
  yearRange,
} from "./events";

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

  it("points at the event's own page", () => {
    expect(eventPath("day-of-service")).toBe("/events/day-of-service");
  });

  it("links a map search for the place, in Dominica", () => {
    const url = new URL(eventMapUrl("The jetty", "colihaut"));
    expect(url.origin).toBe("https://www.google.com");
    expect(url.searchParams.get("query")).toBe("The jetty, Colihaut, Dominica");
  });

  it("says a planned event's month, not a day people might trust", () => {
    const startsAt = at("2027-03-14T18:00:00Z");
    expect(eventWhenText({ startsAt, endsAt: null, dateToConfirm: true })).toBe(
      "March 2027, date to be confirmed",
    );
    expect(eventWhenText({ startsAt, endsAt: null, dateToConfirm: false })).toBe(
      "Sunday 14 March 2027, 2:00 pm",
    );
  });
});

describe("days and months in Dominica time", () => {
  it("puts a late-evening event on its Dominica day, not the UTC one", () => {
    // 9 pm on 31 Jan in Dominica is 1 am on 1 Feb in UTC.
    expect(dominicaDay(at("2027-02-01T01:00:00Z"))).toBe("2027-01-31");
  });

  it("moves between months and across years", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
    expect(shiftMonth("2027-05", 12)).toBe("2028-05");
    expect(monthLabel("2027-01")).toBe("January 2027");
  });

  it("runs a month and a year from Dominica midnight to Dominica midnight", () => {
    const m = monthRange("2027-02");
    expect(m.from.toISOString()).toBe("2027-02-01T04:00:00.000Z");
    expect(m.to.toISOString()).toBe("2027-03-01T04:00:00.000Z");
    expect(yearRange(2027).to.toISOString()).toBe("2028-01-01T04:00:00.000Z");
  });

  it("lays a month out in weeks starting on Sunday", () => {
    // 1 January 2027 is a Friday.
    const weeks = monthGrid("2027-01");
    expect(weeks[0]).toEqual([null, null, null, null, null, "2027-01-01", "2027-01-02"]);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
    expect(weeks.at(-1)?.at(-1)).toBeNull(); // 31 Jan is a Sunday
    // February 2026 starts on a Sunday and fills exactly four weeks.
    expect(monthGrid("2026-02")).toHaveLength(4);
  });

  it("groups events by day and by month, in date order", () => {
    const events = [
      { slug: "b", startsAt: at("2027-01-05T20:00:00Z") },
      { slug: "a", startsAt: at("2027-01-05T13:00:00Z") },
      { slug: "late", startsAt: at("2027-02-01T01:00:00Z") },
    ];
    const byDay = groupByDay(events);
    expect([...byDay.keys()]).toEqual(["2027-01-05", "2027-01-31"]);
    expect(byDay.get("2027-01-05")?.map((e) => e.slug)).toEqual(["a", "b"]);
    const months = groupByMonth(events, 2027);
    expect(months).toHaveLength(12);
    expect(months[0].events.map((e) => e.slug)).toEqual(["a", "b", "late"]);
    expect(months[1].events).toEqual([]);
  });
});

describe("views and filters in the URL", () => {
  it("reads the view, month, year, village and type, ignoring anything unknown", () => {
    expect(parseEventFilters({})).toEqual({ view: "list" });
    expect(
      parseEventFilters({ view: "month", month: "2027-03", village: "Bioche", type: "sport" }),
    ).toEqual({ view: "month", month: "2027-03", village: "bioche", type: "sport" });
    expect(parseEventFilters({ view: "year", year: "2027", month: "2027-03" })).toEqual({
      view: "year",
      year: 2027,
    });
    expect(
      parseEventFilters({ view: "week", month: "2027-13", village: "roseau", type: "party" }),
    ).toEqual({ view: "list" });
    expect(parseEventFilters({ view: "year", year: "1999" })).toEqual({ view: "year" });
  });

  it("writes links in a fixed order, and the plain list needs no view", () => {
    expect(eventsHref({ view: "list" })).toBe("/events");
    expect(eventsHref({ view: "list", village: "dublanc" })).toBe("/events?village=dublanc");
    expect(eventsHref({ view: "month", month: "2027-03", type: "market", village: "bioche" })).toBe(
      "/events?view=month&month=2027-03&village=bioche&type=market",
    );
    expect(eventsHref({ view: "year", year: 2027, month: "2027-03" })).toBe(
      "/events?view=year&year=2027",
    );
  });

  it("shows events for all three villages under each village", () => {
    const whole = { village: null, type: "meeting" as const };
    const bioche = { village: "bioche" as const, type: "sport" as const };
    expect(matchesEventFilters(whole, { village: "colihaut" })).toBe(true);
    expect(matchesEventFilters(bioche, { village: "colihaut" })).toBe(false);
    expect(matchesEventFilters(bioche, { village: "bioche", type: "sport" })).toBe(true);
    expect(matchesEventFilters(bioche, { type: "meeting" })).toBe(false);
  });
});
