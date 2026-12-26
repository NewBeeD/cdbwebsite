import { describe, expect, it } from "vitest";
import {
  countIssuesByStatus,
  issueHref,
  issuesHref,
  matchesIssueFilters,
  parseIssueFilters,
  parseIssueModeration,
  sortIssues,
  withIssueFilter,
  type IssueStatus,
} from "./issues";

function form(fields: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.append(k, v);
  return f;
}

describe("filters", () => {
  it("read the address bar and ignore anything unknown", () => {
    expect(parseIssueFilters({ village: "Bioche", status: "passed-on" })).toEqual({
      village: "bioche",
      status: "passed_on",
    });
    expect(parseIssueFilters({ village: "roseau", status: "lost" })).toEqual({});
  });

  it("write links with hyphens", () => {
    expect(issuesHref({ village: "dublanc", status: "being_fixed" })).toBe(
      "/issues?village=dublanc&status=being-fixed",
    );
    expect(issuesHref(withIssueFilter({ village: "dublanc" }, "village", undefined))).toBe(
      "/issues",
    );
    expect(issueHref(12)).toBe("/issues#issue-12");
  });

  it("match on village and status", () => {
    const i = { village: "bioche" as const, status: "open" as IssueStatus };
    expect(matchesIssueFilters(i, {})).toBe(true);
    expect(matchesIssueFilters(i, { village: "colihaut" })).toBe(false);
    expect(matchesIssueFilters(i, { village: "bioche", status: "fixed" })).toBe(false);
  });
});

describe("the list", () => {
  const at = (d: string) => new Date(`${d}T12:00:00Z`);
  const issues = [
    { number: 1, status: "fixed" as IssueStatus, statusChangedAt: at("2026-12-01") },
    { number: 2, status: "open" as IssueStatus, statusChangedAt: at("2026-11-01") },
    { number: 3, status: "closed" as IssueStatus, statusChangedAt: at("2026-12-10") },
    { number: 4, status: "passed_on" as IssueStatus, statusChangedAt: at("2026-10-01") },
  ];

  it("puts what is still to be dealt with first, newest report first", () => {
    expect(sortIssues(issues).map((i) => i.number)).toEqual([4, 2, 3, 1]);
  });

  it("counts every status, zero included", () => {
    expect(countIssuesByStatus(issues)).toEqual({
      open: 1,
      passed_on: 1,
      being_fixed: 0,
      fixed: 1,
      closed: 1,
    });
  });
});

describe("moderation", () => {
  const ok = { kind: "road", place: "The bend", description: "A pothole", status: "open" };

  it("needs who it was passed to, or why it was closed", () => {
    for (const status of ["passed_on", "closed"]) {
      const r = parseIssueModeration(form({ ...ok, status }), false);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.errors.statusNote).toBeTruthy();
    }
    const r = parseIssueModeration(
      form({ ...ok, status: "passed_on", statusNote: "Public Works" }),
      false,
    );
    expect(r.ok && r.value.statusNote).toBe("Public Works");
  });

  it("shows a photo only on a published report, after the check is ticked", () => {
    const base = { ...ok, photoPublic: "on" };
    const notPublished = parseIssueModeration(form({ ...base, photoChecked: "on" }), true);
    expect(!notPublished.ok && notPublished.errors.photoPublic).toBeTruthy();
    const unchecked = parseIssueModeration(form({ ...base, published: "on" }), true);
    expect(!unchecked.ok && unchecked.errors.photoChecked).toBeTruthy();
    const good = parseIssueModeration(form({ ...base, published: "on", photoChecked: "on" }), true);
    expect(good.ok && good.value).toMatchObject({ published: true, photoPublic: true });
    // No photo: the tick means nothing.
    const none = parseIssueModeration(form({ ...base, published: "on" }), false);
    expect(none.ok && none.value.photoPublic).toBe(false);
  });
});
