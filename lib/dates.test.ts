import { describe, expect, it } from "vitest";
import { ageInWords, dbDay, formatDate, formatDateTime, formatEventWhen, freshness } from "./dates";

describe("dates", () => {
  it("formats in Dominica's time zone", () => {
    // 02:00 UTC on 15 Dec is still 14 Dec in Dominica (UTC-4).
    expect(formatDate("2026-12-15T02:00:00Z")).toBe("14 Dec 2026");
  });

  it("weathers as a page goes quiet", () => {
    const now = "2026-12-21T12:00:00Z";
    expect(freshness("2026-12-14T12:00:00Z", now)).toBe("fresh");
    expect(freshness("2026-11-25T12:00:00Z", now)).toBe("weathering");
    expect(freshness("2026-10-01T12:00:00Z", now)).toBe("weathered");
  });

  it("says the age in plain words", () => {
    const now = "2026-12-21T12:00:00Z";
    expect(ageInWords("2026-12-21T08:00:00Z", now)).toBe("today");
    expect(ageInWords("2026-11-30T12:00:00Z", now)).toBe("3 weeks ago");
    expect(ageInWords("2026-09-01T12:00:00Z", now)).toBe("3 months ago");
  });
});

describe("formatDateTime", () => {
  it("shows the hour in Dominica time (UTC-4)", () => {
    expect(formatDateTime("2026-12-14T18:15:00Z")).toBe("2:15 pm, 14 Dec 2026");
    // 02:30 UTC on the 15th is still the evening of the 14th in Dominica.
    expect(formatDateTime("2026-12-15T02:30:00Z")).toBe("10:30 pm, 14 Dec 2026");
  });
});

describe("toDate", () => {
  it("reads a date-only string as that day in Dominica", () => {
    expect(formatDate("2026-12-21")).toBe("21 Dec 2026");
    expect(formatDate("2026-01-01")).toBe("1 Jan 2026");
  });
});

describe("formatEventWhen", () => {
  it("gives the weekday, date and time in Dominica", () => {
    // 16:00 UTC is noon in Dominica (UTC-4).
    expect(formatEventWhen("2027-01-02T16:00:00Z")).toBe("Saturday 2 January 2027, 12:00 pm");
  });

  it("adds the end time on the same day", () => {
    expect(formatEventWhen("2027-01-02T12:00:00Z", "2027-01-02T18:00:00Z")).toBe(
      "Saturday 2 January 2027, 8:00 am to 2:00 pm",
    );
  });

  it("dates an end on a later day (Dominica's day, not UTC's)", () => {
    // 02:00 UTC on the 3rd is still 10 pm on the 2nd in Dominica.
    expect(formatEventWhen("2027-01-02T22:00:00Z", "2027-01-03T02:00:00Z")).toBe(
      "Saturday 2 January 2027, 6:00 pm to 10:00 pm",
    );
    expect(formatEventWhen("2027-01-02T22:00:00Z", "2027-01-03T14:00:00Z")).toBe(
      "Saturday 2 January 2027, 6:00 pm to Sunday 3 January 2027, 10:00 am",
    );
  });
});

describe("dbDay", () => {
  it("keeps a database date on its own day in Dominica", () => {
    const stored = new Date("2026-09-26T00:00:00Z");
    expect(dbDay(stored)).toBe("2026-09-26");
    expect(formatDate(dbDay(stored))).toBe("26 Sept 2026");
  });
});
