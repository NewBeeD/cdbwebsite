import { describe, expect, it } from "vitest";
import {
  auditChanges,
  auditHref,
  auditRange,
  dominicaInstant,
  dominicaParts,
  formValues,
  parseAdvocacy,
  parseAuditFilters,
  parseEvent,
  parseFileUpload,
  parseMilestone,
  parseMilestoneDone,
  parsePhoto,
  parseProject,
  parsePublishPhoto,
  parseSettings,
  parseUpdate,
  parseWhatsAppUrl,
  slugify,
} from "./content-admin";

function form(fields: Record<string, string | string[]>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    for (const one of Array.isArray(v) ? v : [v]) f.append(k, one);
  }
  return f;
}

const TODAY = "2026-12-23";
const LEAD = "11111111-1111-4111-8111-111111111111";
const PROJECT = "22222222-2222-4222-8222-222222222222";
const CONSENT = "33333333-3333-4333-8333-333333333333";

describe("slugify", () => {
  it("makes a web address from a name", () => {
    expect(slugify("Bioche Basketball Court!")).toBe("bioche-basketball-court");
    expect(slugify("Kwéyòl & culture day")).toBe("kweyol-and-culture-day");
    expect(slugify("  --  ")).toBe("");
    expect(slugify("a".repeat(80)).length).toBe(60);
  });
});

describe("projects", () => {
  const ctx = { planSlugs: ["sport", "roads"], leadIds: new Set([LEAD]) };
  const base = {
    name: "SAMPLE Bioche court",
    villages: ["bioche"],
    status: "in_progress",
    summary: "Resurface the court.",
    bucket: "restricted",
  };

  it("accepts a project and makes its slug from the name", () => {
    const r = parseProject(form({ ...base, budget: "12,500.50", leadId: LEAD }), ctx);
    expect(r.ok && r.value).toMatchObject({
      slug: "sample-bioche-court",
      villages: ["bioche"],
      budgetCents: 1_250_050,
      leadId: LEAD,
      holdReason: null,
    });
  });

  it("needs a reason when the project is on hold", () => {
    const r = parseProject(form({ ...base, status: "on_hold" }), ctx);
    expect(!r.ok && r.errors.holdReason).toMatch(/why/);
    const ok = parseProject(form({ ...base, status: "on_hold", holdReason: "Rain" }), ctx);
    expect(ok.ok && ok.value.holdReason).toBe("Rain");
  });

  it("drops a hold reason once the project moves on", () => {
    const r = parseProject(form({ ...base, holdReason: "Old reason" }), ctx);
    expect(r.ok && r.value.holdReason).toBeNull();
  });

  it("refuses unknown villages, plans, leads and backwards dates", () => {
    const r = parseProject(
      form({
        ...base,
        villages: ["roseau"],
        planSlug: "nope",
        leadId: PROJECT,
        startOn: "2026-05-01",
        finishedOn: "2026-04-01",
        slug: "Bad Slug",
      }),
      ctx,
    );
    expect(!r.ok && Object.keys(r.errors).sort()).toEqual([
      "finishedOn",
      "leadId",
      "planSlug",
      "slug",
      "villages",
    ]);
  });
});

describe("milestones", () => {
  it("takes a title and an optional whole-number weight", () => {
    expect(parseMilestone(form({ title: " Pour  the floor ", weight: "" }))).toEqual({
      ok: true,
      value: { title: "Pour the floor", weight: null },
    });
    expect(parseMilestone(form({ title: "x", weight: "3" }))).toMatchObject({
      value: { weight: 3 },
    });
    for (const weight of ["0", "-1", "1.5", "abc"]) {
      expect(parseMilestone(form({ title: "x", weight })).ok).toBe(false);
    }
  });

  it("is done on a real day that has come", () => {
    expect(parseMilestoneDone(form({ doneOn: TODAY }), TODAY).ok).toBe(true);
    expect(parseMilestoneDone(form({ doneOn: "2026-12-24" }), TODAY).ok).toBe(false);
    expect(parseMilestoneDone(form({ doneOn: "2026-02-30" }), TODAY).ok).toBe(false);
  });
});

describe("advocacy actions", () => {
  const base = {
    takenOn: "2026-11-02",
    type: "letter",
    sentTo: "SAMPLE Ministry",
    summary: "Asked for the road",
  };
  it("accepts an action, with a reply that came after it", () => {
    const r = parseAdvocacy(
      form({ ...base, response: "Will survey", responseOn: "2026-11-20" }),
      TODAY,
    );
    expect(r.ok && r.value.responseOn).toBe("2026-11-20");
  });
  it("refuses a reply before the action, or a reply date with no reply", () => {
    const r = parseAdvocacy(form({ ...base, responseOn: "2026-10-01" }), TODAY);
    expect(!r.ok && Object.keys(r.errors).sort()).toEqual(["response", "responseOn"]);
  });
});

describe("photos and the consent check", () => {
  const ctx = { today: TODAY, consentIds: new Set([CONSENT]) };

  it("asks whether anyone is in the photo", () => {
    const r = parsePhoto(form({ caption: "Court" }), ctx);
    expect(!r.ok && r.errors.showsPeople).toBeTruthy();
  });

  it("publishes a photo without people straight away", () => {
    const r = parsePhoto(form({ showsPeople: "no", publish: "on", stage: "after" }), ctx);
    expect(r.ok && r.value).toMatchObject({
      publish: true,
      stage: "after",
      consent: { kind: "none" },
    });
  });

  it("won't publish people without a recorded permission and the tick", () => {
    const r = parsePhoto(form({ showsPeople: "yes", publish: "on" }), ctx);
    expect(!r.ok && Object.keys(r.errors).sort()).toEqual(["consentChoice", "permissionChecked"]);
    const noTick = parsePhoto(
      form({ showsPeople: "yes", publish: "on", consentChoice: CONSENT }),
      ctx,
    );
    expect(!noTick.ok && Object.keys(noTick.errors)).toEqual(["permissionChecked"]);
    const ok = parsePhoto(
      form({ showsPeople: "yes", publish: "on", consentChoice: CONSENT, permissionChecked: "on" }),
      ctx,
    );
    expect(ok.ok && ok.value.consent).toEqual({ kind: "existing", id: CONSENT });
  });

  it("keeps a photo of people private without asking for permission yet", () => {
    const r = parsePhoto(form({ showsPeople: "yes" }), ctx);
    expect(r.ok && r.value).toMatchObject({ publish: false, consent: { kind: "none" } });
  });

  it("records a new permission, and for a child needs the parent", () => {
    const child = parsePhoto(
      form({
        showsPeople: "yes",
        publish: "on",
        permissionChecked: "on",
        consentChoice: "new",
        consentSubject: "SAMPLE Child",
        consentMinor: "on",
        consentGivenOn: TODAY,
      }),
      ctx,
    );
    expect(!child.ok && Object.keys(child.errors)).toEqual(["consentGivenBy"]);
    const adult = parsePhoto(
      form({
        showsPeople: "yes",
        publish: "on",
        permissionChecked: "on",
        consentChoice: "new",
        consentSubject: "SAMPLE Adult",
        consentGivenOn: TODAY,
      }),
      ctx,
    );
    expect(adult.ok && adult.value.consent).toEqual({
      kind: "new",
      subjectName: "SAMPLE Adult",
      subjectIsMinor: false,
      givenBy: "SAMPLE Adult",
      givenOn: TODAY,
    });
  });

  it("refuses a permission that isn't in force", () => {
    const r = parsePhoto(
      form({ showsPeople: "yes", consentChoice: PROJECT, permissionChecked: "on", publish: "on" }),
      ctx,
    );
    expect(!r.ok && r.errors.consentChoice).toMatch(/list/);
  });

  it("checks the same when a kept-back photo is published later", () => {
    const people = { ...ctx, showsPeople: true };
    expect(parsePublishPhoto(form({}), people).ok).toBe(false);
    expect(
      parsePublishPhoto(form({ consentChoice: CONSENT, permissionChecked: "on" }), people).ok,
    ).toBe(true);
    expect(parsePublishPhoto(form({}), { ...ctx, showsPeople: false }).ok).toBe(true);
  });
});

describe("news posts", () => {
  const ids = new Set([PROJECT]);
  it("saves a draft or publishes, by the button pressed", () => {
    const draft = parseUpdate(form({ title: "Hi", body: "Text" }), {
      projectIds: ids,
      needsProject: false,
    });
    expect(draft.ok && draft.value.publish).toBe(false);
    const pub = parseUpdate(form({ title: "Hi", body: "Text\r\nmore", intent: "publish" }), {
      projectIds: ids,
      needsProject: false,
    });
    expect(pub.ok && pub.value).toMatchObject({ publish: true, body: "Text\nmore" });
  });
  it("keeps a project lead to their own projects", () => {
    const none = parseUpdate(form({ title: "Hi", body: "x" }), {
      projectIds: ids,
      needsProject: true,
    });
    expect(!none.ok && none.errors.projectId).toMatch(/your projects/);
    const other = parseUpdate(form({ title: "Hi", body: "x", projectId: LEAD }), {
      projectIds: ids,
      needsProject: true,
    });
    expect(other.ok).toBe(false);
  });
});

describe("events", () => {
  const base = {
    title: "SAMPLE Court day",
    type: "sport",
    startDay: "2027-01-09",
    startTime: "16:00",
    place: "Bioche court",
    organiser: "SAMPLE Youth club",
  };
  it("reads times as Dominica time (UTC-4)", () => {
    const r = parseEvent(form({ ...base, endTime: "18:30", approved: "on", isFree: "on" }));
    expect(r.ok && r.value.startsAt.toISOString()).toBe("2027-01-09T20:00:00.000Z");
    expect(r.ok && r.value.endsAt?.toISOString()).toBe("2027-01-09T22:30:00.000Z");
    expect(r.ok && r.value).toMatchObject({ approved: true, isFree: true });
  });
  it("refuses an end before the start", () => {
    const r = parseEvent(form({ ...base, endTime: "15:00" }));
    expect(!r.ok && r.errors.endTime).toMatch(/before/);
  });
  it("round-trips Dominica date and time", () => {
    const at = dominicaInstant("2027-03-01", "07:05");
    expect(dominicaParts(at)).toEqual({ day: "2027-03-01", time: "07:05" });
    expect(dominicaParts(dominicaInstant("2027-03-01", "23:30"))).toEqual({
      day: "2027-03-01",
      time: "23:30",
    });
  });
});

describe("files", () => {
  it("needs a title and a kind, and an allowed project", () => {
    const ctx = { projectIds: new Set([PROJECT]) };
    expect(
      parseFileUpload(form({ title: "Letter", kind: "letter", projectId: PROJECT }), ctx).ok,
    ).toBe(true);
    expect(parseFileUpload(form({ title: "", kind: "receipt" }), ctx).ok).toBe(false);
    expect(parseFileUpload(form({ title: "x", kind: "report", projectId: LEAD }), ctx).ok).toBe(
      false,
    );
  });
});

describe("site settings", () => {
  it("needs a message to switch emergency mode on", () => {
    expect(parseSettings(form({ emergencyMode: "on" })).ok).toBe(false);
    const r = parseSettings(form({ emergencyMode: "on", emergencyMessage: "SAMPLE storm" }));
    expect(r.ok && r.value).toEqual({
      emergencyMode: true,
      emergencyMessage: "SAMPLE storm",
      whatsappUrl: null,
    });
  });
  it("accepts only real WhatsApp links", () => {
    expect(parseWhatsAppUrl("https://whatsapp.com/channel/abc")).toBe(
      "https://whatsapp.com/channel/abc",
    );
    expect(parseWhatsAppUrl("https://chat.whatsapp.com/xyz")).not.toBeNull();
    expect(parseWhatsAppUrl("http://whatsapp.com/channel/abc")).toBeNull();
    expect(parseWhatsAppUrl("https://whatsapp.com.evil.example/x")).toBeNull();
    expect(parseWhatsAppUrl("javascript:alert(1)")).toBeNull();
    expect(parseSettings(form({ whatsappUrl: "https://evil.example" })).ok).toBe(false);
  });
});

describe("audit log filters", () => {
  it("reads only filters it knows", () => {
    const f = parseAuditFilters({
      user: LEAD.toUpperCase(),
      table: "transactions",
      from: "2026-12-01",
      to: "2026-11-01",
      before: "120",
    });
    expect(f).toEqual({
      userId: LEAD,
      system: false,
      table: "transactions",
      from: "2026-12-01",
      to: null,
      before: BigInt(120),
    });
    expect(parseAuditFilters({ user: "x", table: "pg_shadow", before: "1; drop" })).toMatchObject({
      userId: null,
      table: null,
      before: null,
    });
    expect(parseAuditFilters({ user: "system" }).system).toBe(true);
  });

  it("builds links and day ranges in Dominica time", () => {
    const f = parseAuditFilters({ table: "events", from: "2026-12-01", to: "2026-12-01" });
    expect(auditHref(f, BigInt(99))).toBe(
      "/admin/audit?table=events&from=2026-12-01&to=2026-12-01&before=99",
    );
    expect(auditRange(f)).toEqual({
      gte: new Date("2026-12-01T04:00:00Z"),
      lt: new Date("2026-12-02T04:00:00Z"),
    });
  });

  it("shows what changed, field by field", () => {
    expect(
      auditChanges(
        { id: "1", title: "Old", done: false, updated_at: "a" },
        { id: "1", title: "New", done: true, updated_at: "b" },
      ),
    ).toEqual([
      { field: "title", before: "Old", after: "New" },
      { field: "done", before: "false", after: "true" },
    ]);
    expect(auditChanges(null, { id: "1", note: null })).toEqual([
      { field: "id", before: null, after: "1" },
    ]);
  });
});

describe("formValues", () => {
  it("keeps repeated fields as a list", () => {
    expect(formValues(form({ villages: ["bioche", "dublanc"], name: "x" }))).toEqual({
      villages: ["bioche", "dublanc"],
      name: "x",
    });
  });
});
