import { describe, expect, it } from "vitest";
import { ageInWords, formatDate, freshness } from "./dates";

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
