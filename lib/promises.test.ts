import { describe, expect, it } from "vitest";
import {
  countPromisesBy,
  groupForVillage,
  historyLines,
  matchesPromiseFilters,
  parsePastPromise,
  parsePromise,
  parsePromiseFilters,
  promisePlace,
  promisesHref,
  sortPromises,
  type PromiseSnapshot,
} from "./promises";

function form(entries: Record<string, string | string[]>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) {
    for (const one of Array.isArray(v) ? v : [v]) f.append(k, one);
  }
  return f;
}

const PROJECT = "00000000-0000-4000-8000-000000000001";
const DOC = "00000000-0000-4000-8000-000000000002";

describe("tracker filters", () => {
  it("read the address bar and ignore anything unknown", () => {
    expect(
      parsePromiseFilters({ village: "Bioche", status: "working-on-it", plan: "tourism" }),
    ).toEqual({ village: "bioche", status: "working_on_it", plan: "tourism" });
    expect(parsePromiseFilters({ village: "roseau", status: "late", plan: "x" })).toEqual({});
  });

  it("write links in one order", () => {
    expect(promisesHref({ status: "not_started", village: "dublanc" })).toBe(
      "/plan/promises?village=dublanc&status=not-started",
    );
    expect(promisesHref({})).toBe("/plan/promises");
  });

  it("count a whole-constituency promise in every village", () => {
    const wide = { villages: [], planSlug: null, status: "done" as const };
    const bioche = { villages: ["bioche" as const], planSlug: "tourism", status: "done" as const };
    expect(matchesPromiseFilters(wide, { village: "colihaut" })).toBe(true);
    expect(matchesPromiseFilters(bioche, { village: "colihaut" })).toBe(false);
    const counts = countPromisesBy([wide, bioche], { status: "done" }, "village", [
      "colihaut",
      "bioche",
    ]);
    expect([...counts]).toEqual([
      ["colihaut", 1],
      ["bioche", 2],
    ]);
  });

  it("list live work first, then the manifesto's order", () => {
    const sorted = sortPromises([
      { status: "not_started", position: 1, title: "a" },
      { status: "changed", position: 0, title: "b" },
      { status: "working_on_it", position: 9, title: "c" },
      { status: "not_started", position: 0, title: "d" },
    ]);
    expect(sorted.map((p) => p.title)).toEqual(["c", "d", "a", "b"]);
  });
});

describe("a village's promises", () => {
  const p = (
    title: string,
    villages: ("colihaut" | "dublanc" | "bioche")[],
    syndicate = false,
  ) => ({
    title,
    villages,
    syndicate,
    position: 0,
  });

  it("give Syndicate its own group on Dublanc's page, and the constituency's last", () => {
    const groups = groupForVillage(
      [
        p("Jetty", ["dublanc"]),
        p("Power", ["dublanc"], true),
        p("Care", []),
        p("Court", ["bioche"]),
      ],
      "dublanc",
    );
    expect(groups.map((g) => [g.heading, g.promises.map((x) => x.title)])).toEqual([
      ["What we will do in Dublanc", ["Jetty"]],
      ["What we will do in Syndicate", ["Power"]],
      ["For the whole constituency", ["Care"]],
    ]);
    expect(groups[1].syndicate).toBe(true);
  });

  it("say where a promise is for", () => {
    expect(promisePlace(p("x", ["dublanc"], true))).toBe("Syndicate");
    expect(promisePlace(p("x", ["colihaut", "bioche"]))).toBe("Colihaut, Bioche");
    expect(promisePlace(p("x", []))).toBe("Whole constituency");
  });
});

describe("history", () => {
  const at = (day: number) => new Date(Date.UTC(2026, 11, day));
  const snap = (day: number, s: Partial<PromiseSnapshot>): PromiseSnapshot => ({
    changedAt: at(day),
    status: "not_started",
    reason: null,
    title: "Fix the road",
    detail: null,
    ...s,
  });

  it("says what changed each time, newest first", () => {
    const lines = historyLines([
      snap(1, {}),
      snap(5, { status: "working_on_it", reason: "Survey done" }),
      snap(7, { status: "working_on_it", reason: "Digging started" }),
      snap(9, { status: "changed", reason: "Now a bigger road", title: "Fix and widen the road" }),
    ]);
    expect(lines.map((l) => l.lines)).toEqual([
      ["Working on it → Changed.", "Now a bigger road", "Wording changed. Before: “Fix the road”"],
      ["Note: Digging started"],
      ["Not started → Working on it.", "Survey done"],
      ["Added to the tracker: Not started."],
    ]);
    expect(lines[0].at).toEqual(at(9));
  });
});

describe("the promise form", () => {
  const ctx = { projectIds: new Set([PROJECT]) };

  it("takes a promise and makes its slug from the title", () => {
    const r = parsePromise(
      form({
        title: "  Fix the   farm roads ",
        plan: "roads-water-and-power",
        villages: ["colihaut"],
        projectId: PROJECT,
        status: "working_on_it",
        position: "10",
      }),
      ctx,
    );
    expect(r).toEqual({
      ok: true,
      value: {
        slug: "fix-the-farm-roads",
        title: "Fix the farm roads",
        detail: null,
        planSlug: "roads-water-and-power",
        villages: ["colihaut"],
        syndicate: false,
        projectId: PROJECT,
        status: "working_on_it",
        reason: null,
        position: 10,
      },
    });
  });

  it("keeps an existing promise's slug", () => {
    const r = parsePromise(form({ title: "New words", status: "done", slug: "other" }), {
      ...ctx,
      existingSlug: "old-slug",
    });
    expect(r.ok && r.value.slug).toBe("old-slug");
  });

  it("needs a reason for Changed, Dublanc for Syndicate, and a real project", () => {
    const r = parsePromise(
      form({
        title: "Power",
        status: "changed",
        syndicate: "on",
        villages: ["bioche"],
        projectId: "00000000-0000-4000-8000-0000000000ff",
      }),
      ctx,
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["projectId", "reason", "syndicate"]);
  });
});

describe("the past promise form", () => {
  const ctx = { documentIds: new Set([DOC]), today: "2026-12-25" };
  const base = {
    title: "A new road",
    saidBy: "Government of Dominica, Budget address",
    saidOn: "2019-07-30",
    sourceLabel: "Budget address 2019, page 12",
  };

  it("takes an entry with a link or a public document", () => {
    const withLink = parsePastPromise(
      form({ ...base, sourceUrl: "https://example.com/budget" }),
      ctx,
    );
    expect(withLink.ok && withLink.value.sourceUrl).toBe("https://example.com/budget");
    const withDoc = parsePastPromise(form({ ...base, sourceDocumentId: DOC }), ctx);
    expect(withDoc.ok && withDoc.value.sourceDocumentId).toBe(DOC);
  });

  it("refuses an entry without a source, a date, or with a future date", () => {
    const none = parsePastPromise(form(base), ctx);
    expect(!none.ok && none.errors.sourceUrl).toMatch(/No source, no entry/);
    const noDate = parsePastPromise(
      form({ ...base, saidOn: "", sourceUrl: "https://x.example" }),
      ctx,
    );
    expect(!noDate.ok && noDate.errors.saidOn).toBeTruthy();
    const future = parsePastPromise(
      form({ ...base, saidOn: "2027-01-01", sourceUrl: "https://x.example" }),
      ctx,
    );
    expect(!future.ok && future.errors.saidOn).toMatch(/future/);
    const badLink = parsePastPromise(form({ ...base, sourceUrl: "javascript:alert(1)" }), ctx);
    expect(!badLink.ok && badLink.errors.sourceUrl).toMatch(/https/);
  });
});
