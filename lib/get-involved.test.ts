import { describe, expect, it } from "vitest";
import {
  contactFrom,
  parseIdea,
  parseIdeaReview,
  parseProjectSlug,
  parseReport,
  parseVolunteer,
  staffEmail,
  VOLUNTEER_SKILLS,
} from "./get-involved";

function form(fields: Record<string, string | string[]>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    for (const one of [v].flat()) f.append(k, one);
  }
  return f;
}

describe("volunteer sign-up", () => {
  const ok = { name: "  SAMPLE   Helper ", phone: "767 555 0100", consent: "yes" };

  it("needs a name, a way to reach them and the consent tick", () => {
    const r = parseVolunteer(form({}));
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(Object.keys(r.errors).sort()).toEqual(["consent", "name", "phone"]);
  });

  it("takes an email instead of a phone, lower-cased", () => {
    const r = parseVolunteer(form({ name: "x", email: "Me@Example.COM", consent: "yes" }));
    expect(r.ok && r.value).toMatchObject({ email: "me@example.com", phone: null });
  });

  it("keeps known skills once each, in the list's order, and refuses others", () => {
    const r = parseVolunteer(form({ ...ok, skills: ["teaching", "building", "teaching"] }));
    expect(r.ok && r.value.skills).toEqual(["building", "teaching"]);
    expect(r.ok && r.value.name).toBe("SAMPLE Helper");
    const bad = parseVolunteer(form({ ...ok, skills: ["juggling"] }));
    expect(bad.ok).toBe(false);
    expect(VOLUNTEER_SKILLS).toHaveLength(6);
  });

  it("keeps everything typed after a mistake", () => {
    const r = parseVolunteer(form({ name: "SAMPLE", skills: ["cooking"], note: "hi" }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.values).toMatchObject({ name: "SAMPLE", skills: "cooking", note: "hi" });
  });

  it("notes the project they came from, if the address is a real slug", () => {
    expect(parseVolunteer(form({ ...ok, project: "bioche-court" })).ok).toBe(true);
    const r = parseVolunteer(form({ ...ok, project: "bioche-court" }));
    expect(r.ok && r.value.projectSlug).toBe("bioche-court");
    expect(parseProjectSlug("../etc")).toBeNull();
    expect(parseProjectSlug("A-b")).toBe("a-b");
  });

  it("refuses a village that isn't one of the three", () => {
    expect(parseVolunteer(form({ ...ok, village: "roseau" })).ok).toBe(false);
  });
});

describe("the ideas box", () => {
  it("needs only the idea; name and contact are optional", () => {
    expect(parseIdea(form({})).ok).toBe(false);
    const r = parseIdea(form({ idea: " Fix the steps \r\n by the river " }));
    expect(r.ok && r.value).toEqual({
      idea: "Fix the steps \n by the river",
      village: null,
      name: null,
      contact: null,
    });
  });

  it("checks a contact when one is given", () => {
    expect(parseIdea(form({ idea: "x", contact: "not a number" })).ok).toBe(false);
    expect(contactFrom("767-555-0100")).toBe("767-555-0100");
    expect(contactFrom("A@B.co")).toBe("a@b.co");
  });

  it("records what became of an idea", () => {
    expect(parseIdeaReview(form({ status: "maybe" })).ok).toBe(false);
    const r = parseIdeaReview(form({ status: "noted", staffNote: "", projectId: "" }));
    expect(r.ok && r.value).toEqual({ status: "noted", staffNote: null, projectId: null });
  });
});

describe("report a problem", () => {
  const ok = {
    kind: "road",
    village: "bioche",
    place: "The bend",
    description: "A pothole",
  };

  it("needs the kind, village, place and description", () => {
    const r = parseReport(form({}));
    expect(r.ok).toBe(false);
    if (!r.ok)
      expect(Object.keys(r.errors).sort()).toEqual(["description", "kind", "place", "village"]);
  });

  it("keeps the reporter optional and private", () => {
    const r = parseReport(form(ok));
    expect(r.ok && r.value).toMatchObject({ reporterName: null, reporterContact: null });
    const named = parseReport(
      form({ ...ok, reporterName: "SAMPLE", reporterContact: "7675550100" }),
    );
    expect(named.ok && named.value.reporterContact).toBe("7675550100");
  });

  it("refuses an unknown kind and a long place", () => {
    expect(parseReport(form({ ...ok, kind: "aliens" })).ok).toBe(false);
    expect(parseReport(form({ ...ok, place: "x".repeat(161) })).ok).toBe(false);
  });
});

describe("staff emails", () => {
  it("say what came in and where to look, with no words from the sender", () => {
    const e = staffEmail(
      "report",
      "Issue #4, road in Bioche",
      "https://example.test/admin/issues/4",
    );
    expect(e.subject).toBe("Problem reported: Issue #4, road in Bioche");
    expect(e.text).toContain("https://example.test/admin/issues/4");
    expect(e.text).toContain("off the public Issues list");
    expect(staffEmail("idea", "a new idea", "u").text).not.toContain("Issues list");
  });
});
