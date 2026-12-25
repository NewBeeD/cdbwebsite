import { describe, expect, it } from "vitest";
import { parseEventSubmission, parseSenderContact, submissionEmail } from "./event-submit";

const now = new Date("2026-12-27T16:00:00Z");

function form(overrides: Record<string, string | null> = {}): FormData {
  const base: Record<string, string> = {
    title: "SAMPLE Youth football tournament",
    type: "sport",
    description: "SAMPLE text.",
    audience: "Youths 12 to 18",
    isFree: "on",
    startDay: "2027-01-09",
    startTime: "15:00",
    endTime: "18:00",
    place: "Colihaut playing field",
    village: "colihaut",
    organiser: "SAMPLE Colihaut Sports Club",
    contactName: "",
    contactPhone: "",
    senderName: "SAMPLE Sender",
    senderContact: "767 555 0100",
    senderNote: "",
    permission: "yes",
  };
  const f = new FormData();
  for (const [k, v] of Object.entries({ ...base, ...overrides })) {
    if (v !== null) f.set(k, v);
  }
  return f;
}

describe("parseEventSubmission", () => {
  it("accepts a complete event, never approved, never SAMPLE, with a real day", () => {
    const parsed = parseEventSubmission(form(), now);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value.event.title).toBe("SAMPLE Youth football tournament");
    expect(parsed.value.event.startsAt.toISOString()).toBe("2027-01-09T19:00:00.000Z");
    expect(parsed.value.event.dateToConfirm).toBe(false);
    expect(parsed.value.event).not.toHaveProperty("approved");
    expect(parsed.value.event).not.toHaveProperty("isSample");
    expect(parsed.value.event).not.toHaveProperty("recap");
    expect(parsed.value.sender).toEqual({
      name: "SAMPLE Sender",
      contact: "767 555 0100",
      note: null,
    });
  });

  it("ignores staff-only fields a sender adds to the form", () => {
    const parsed = parseEventSubmission(
      form({ approved: "on", isSample: "on", recap: "Hacked", dateToConfirm: "on" }),
      now,
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value.event).not.toHaveProperty("approved");
    expect(parsed.value.event.dateToConfirm).toBe(false);
  });

  it("needs the sender's name, a way to reach them and the permission tick", () => {
    const parsed = parseEventSubmission(
      form({ senderName: "", senderContact: "not a number", permission: null }),
      now,
    );
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(Object.keys(parsed.errors).sort()).toEqual([
      "permission",
      "senderContact",
      "senderName",
    ]);
    // What was typed comes back, so nothing is lost.
    expect(parsed.values.title).toBe("SAMPLE Youth football tournament");
  });

  it("turns away events that are already over", () => {
    const parsed = parseEventSubmission(form({ startDay: "2026-12-01" }), now);
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.errors.startDay).toMatch(/passed/);
  });

  it("asks which group runs it, in plain words", () => {
    const parsed = parseEventSubmission(form({ organiser: "" }), now);
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.errors.organiser).toMatch(/council, club, church or group/);
  });
});

describe("parseSenderContact", () => {
  it("takes a phone number or an email address", () => {
    expect(parseSenderContact(" 767-555-0100 ")).toBe("767-555-0100");
    expect(parseSenderContact("Sample@Example.TEST")).toBe("sample@example.test");
    expect(parseSenderContact("call me")).toBeNull();
    expect(parseSenderContact("a@b")).toBeNull();
    expect(parseSenderContact("")).toBeNull();
  });
});

describe("submissionEmail", () => {
  it("names the event and links the admin page, with nothing about the sender", () => {
    const email = submissionEmail(
      { title: "SAMPLE Event", organiser: "SAMPLE Club", when: "Saturday 9 January 2027, 3:00 pm" },
      "https://example.test/admin/content/events/1",
    );
    expect(email.subject).toBe("Event sent in: SAMPLE Event");
    expect(email.text).toContain("https://example.test/admin/content/events/1");
    expect(email.text).not.toContain("SAMPLE Sender");
  });
});
