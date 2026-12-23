import { describe, expect, it } from "vitest";
import {
  groupByVillage,
  parseCheckOutcome,
  parseCheckRequest,
  parseEmergencyItem,
  statusLabel,
  telHref,
} from "./emergency";

function form(values: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.set(k, v);
  return f;
}

describe("emergency items", () => {
  it("reads statuses in the words of each kind", () => {
    expect(statusLabel("shelter", "limited")).toBe("Nearly full");
    expect(statusLabel("road", "limited")).toBe("Passable with care");
    expect(statusLabel("supply", "limited")).toBe("Running low");
    expect(statusLabel("road", null)).toBe("Not known yet");
    expect(statusLabel("phone_number", null)).toBeNull();
  });

  it("groups by village: the whole constituency first, each in the admin's order", () => {
    const groups = groupByVillage([
      { village: "bioche" as const, position: 0, name: "B" },
      { village: null, position: 1, name: "Z" },
      { village: null, position: 0, name: "Y" },
      { village: "colihaut" as const, position: 0, name: "C2" },
      { village: "colihaut" as const, position: 0, name: "C1" },
    ]);
    expect(groups.map((g) => g.heading)).toEqual(["All three villages", "Colihaut", "Bioche"]);
    expect(groups[0].items.map((i) => i.name)).toEqual(["Y", "Z"]);
    expect(groups[1].items.map((i) => i.name)).toEqual(["C1", "C2"]);
  });

  it("makes tel: links from typed numbers, short ones included", () => {
    expect(telHref("999")).toBe("tel:999");
    expect(telHref("+1 (767) 555-0100")).toBe("tel:+17675550100");
    expect(telHref("12")).toBeNull();
  });

  it("parses a shelter, with the whole constituency as no village", () => {
    const r = parseEmergencyItem(
      form({
        kind: "shelter",
        village: "dublanc",
        name: "  SAMPLE   school ",
        status: "limited",
        position: "2",
        details: "Bring water.\r\nPets outside.",
      }),
    );
    expect(r).toEqual({
      ok: true,
      value: {
        kind: "shelter",
        village: "dublanc",
        position: 2,
        name: "SAMPLE school",
        details: "Bring water.\nPets outside.",
        phone: null,
        status: "limited",
      },
    });
    const all = parseEmergencyItem(form({ kind: "road", village: "all", name: "Main road" }));
    expect(all.ok && all.value).toMatchObject({ village: null, status: null, position: 0 });
  });

  it("needs a number for a phone number, and never gives it a status", () => {
    const none = parseEmergencyItem(form({ kind: "phone_number", name: "Police" }));
    expect(none.ok).toBe(false);
    if (!none.ok) expect(Object.keys(none.errors)).toEqual(["phone"]);
    const ok = parseEmergencyItem(
      form({ kind: "phone_number", name: "Police", phone: "999", status: "open" }),
    );
    expect(ok.ok && ok.value).toMatchObject({ phone: "999", status: null });
  });

  it("refuses unknown choices and oversize text", () => {
    const r = parseEmergencyItem(
      form({
        kind: "castle",
        village: "roseau",
        name: "x".repeat(121),
        status: "flooded",
        position: "-1",
        phone: "call me",
        details: "d".repeat(501),
      }),
    );
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(Object.keys(r.errors).sort()).toEqual(
        ["details", "kind", "name", "phone", "position", "status", "village"].sort(),
      );
    }
  });
});

describe("check on someone", () => {
  const good = {
    personName: "SAMPLE Auntie",
    village: "bioche",
    whereabouts: "By the  church",
    personPhone: "",
    note: "Needs her pills.",
    requesterName: "SAMPLE Niece",
    requesterContact: "Niece@Example.com",
    relationship: "Niece",
  };

  it("takes a full request, trimmed, with an email or a phone to answer on", () => {
    const r = parseCheckRequest(form(good));
    expect(r).toEqual({
      ok: true,
      value: {
        personName: "SAMPLE Auntie",
        village: "bioche",
        whereabouts: "By the church",
        personPhone: null,
        requesterName: "SAMPLE Niece",
        requesterContact: "niece@example.com",
        relationship: "Niece",
        note: "Needs her pills.",
      },
    });
    const phone = parseCheckRequest(form({ ...good, requesterContact: "+1 212 555 0100" }));
    expect(phone.ok && phone.value.requesterContact).toBe("+1 212 555 0100");
  });

  it("explains what is missing and keeps what was typed", () => {
    const r = parseCheckRequest(
      form({ personName: "SAMPLE Uncle", requesterContact: "not a number" }),
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(Object.keys(r.errors).sort()).toEqual(
      ["requesterContact", "requesterName", "village", "whereabouts"].sort(),
    );
    expect(r.values.personName).toBe("SAMPLE Uncle");
  });

  it("checks the person's phone and the sizes", () => {
    const r = parseCheckRequest(
      form({ ...good, personPhone: "abc", note: "n".repeat(1001), village: "roseau" }),
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["note", "personPhone", "village"]);
  });

  it("records an outcome; needing help needs a note", () => {
    expect(parseCheckOutcome(form({ outcome: "safe" }))).toEqual({
      ok: true,
      value: { outcome: "safe", outcomeNote: null },
    });
    expect(parseCheckOutcome(form({ outcome: "needs_help" })).ok).toBe(false);
    expect(parseCheckOutcome(form({ outcome: "needs_help", outcomeNote: "Roof gone" })).ok).toBe(
      true,
    );
    expect(parseCheckOutcome(form({ outcome: "fine" })).ok).toBe(false);
  });
});
