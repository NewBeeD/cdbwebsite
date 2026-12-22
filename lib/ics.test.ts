import { describe, expect, it } from "vitest";
import { buildIcs, icsDateTime, icsEscape, icsFold } from "./ics";

const now = new Date("2026-12-21T12:00:00Z");

describe("icsDateTime", () => {
  it("writes UTC basic format", () => {
    expect(icsDateTime(new Date("2026-12-28T16:00:00.000Z"))).toBe("20261228T160000Z");
  });
});

describe("icsEscape", () => {
  it("escapes the characters iCalendar reserves", () => {
    expect(icsEscape("Bats, balls; water\\gloves\nBring a friend")).toBe(
      "Bats\\, balls\\; water\\\\gloves\\nBring a friend",
    );
  });
});

describe("icsFold", () => {
  it("leaves short lines alone", () => {
    expect(icsFold("SUMMARY:Clean-up")).toBe("SUMMARY:Clean-up");
  });

  it("folds long lines at 75 bytes without splitting accented letters", () => {
    const line = `DESCRIPTION:${"é".repeat(80)}`;
    const folded = icsFold(line);
    const encoder = new TextEncoder();
    for (const part of folded.split("\r\n")) {
      expect(encoder.encode(part).length).toBeLessThanOrEqual(75);
      expect(part).not.toContain("\uFFFD");
    }
    expect(
      folded
        .split("\r\n")
        .map((p, i) => (i === 0 ? p : p.slice(1)))
        .join(""),
    ).toBe(line);
  });
});

describe("buildIcs", () => {
  const event = {
    uid: "sample-colihaut-beach-clean-up@example.test",
    title: "SAMPLE: Colihaut beach clean-up",
    startsAt: new Date("2026-12-28T15:00:00Z"),
    endsAt: new Date("2026-12-28T18:00:00Z"),
    location: "Colihaut bay front, Colihaut",
    description: "Bring gloves, water",
    url: "https://example.test/events/sample-colihaut-beach-clean-up",
  };

  it("builds one event with CRLF line endings", () => {
    const ics = buildIcs(event, now);
    expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(ics.endsWith("END:VEVENT\r\nEND:VCALENDAR\r\n")).toBe(true);
    expect(ics).not.toMatch(/[^\r]\n/);
    expect(ics).toContain("DTSTART:20261228T150000Z\r\n");
    expect(ics).toContain("DTEND:20261228T180000Z\r\n");
    expect(ics).toContain("DTSTAMP:20261221T120000Z\r\n");
    expect(ics).toContain("LOCATION:Colihaut bay front\\, Colihaut\r\n");
    expect(ics).toContain("DESCRIPTION:Bring gloves\\, water\r\n");
  });

  it("leaves out the end, place and details when they aren't known", () => {
    const ics = buildIcs(
      { uid: "x@example.test", title: "Meeting", startsAt: event.startsAt },
      now,
    );
    expect(ics).not.toContain("DTEND");
    expect(ics).not.toContain("LOCATION");
    expect(ics).not.toContain("DESCRIPTION");
  });

  it("ignores an end time that isn't after the start", () => {
    const ics = buildIcs({ ...event, endsAt: event.startsAt }, now);
    expect(ics).not.toContain("DTEND");
  });
});
