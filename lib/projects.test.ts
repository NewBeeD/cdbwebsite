import { describe, expect, it } from "vitest";
import {
  byStatusThenName,
  countBy,
  filterProjects,
  fundedShare,
  hoursLabel,
  parseProjectFilters,
  projectMoney,
  trackerHref,
  volunteerTotals,
  withFilter,
  type FilterableProject,
} from "./projects";

const projects: (FilterableProject & { name: string })[] = [
  { name: "Court", villages: ["bioche"], planSlug: "youth-and-sport", status: "in_progress" },
  {
    name: "Power",
    villages: ["dublanc"],
    planSlug: "roads-water-and-power",
    status: "advocating",
  },
  {
    name: "Bakery",
    villages: ["colihaut", "dublanc", "bioche"],
    planSlug: "fishing-and-farming",
    status: "seeking_funds",
  },
  { name: "Idea", villages: ["bioche"], planSlug: null, status: "idea" },
];

describe("parseProjectFilters", () => {
  it("reads village, plan and status from the URL", () => {
    expect(
      parseProjectFilters({ village: "bioche", plan: "youth-and-sport", status: "in-progress" }),
    ).toEqual({ village: "bioche", plan: "youth-and-sport", status: "in_progress" });
  });

  it("accepts underscores and capitals in a hand-typed link", () => {
    expect(parseProjectFilters({ status: "SEEKING_FUNDS", village: " Dublanc " })).toEqual({
      status: "seeking_funds",
      village: "dublanc",
    });
  });

  it("ignores anything it doesn't know, and repeats past the first", () => {
    expect(parseProjectFilters({ village: "roseau", plan: "nope", status: "done" })).toEqual({});
    expect(parseProjectFilters({ village: ["colihaut", "bioche"] })).toEqual({
      village: "colihaut",
    });
    expect(parseProjectFilters({})).toEqual({});
  });
});

describe("trackerHref", () => {
  it("keeps filters in a fixed order, so the same filters make the same link", () => {
    expect(trackerHref({ status: "on_hold", village: "bioche" })).toBe(
      "/projects?village=bioche&status=on-hold",
    );
    expect(trackerHref({})).toBe("/projects");
  });

  it("round-trips through the parser", () => {
    const f = { village: "dublanc", plan: "tourism", status: "in_progress" } as const;
    const q = Object.fromEntries(new URL(trackerHref(f), "https://x.test").searchParams);
    expect(parseProjectFilters(q)).toEqual(f);
  });

  it("changes one filter and keeps the rest", () => {
    const f = { village: "bioche", status: "idea" } as const;
    expect(trackerHref(withFilter(f, "status", undefined))).toBe("/projects?village=bioche");
    expect(trackerHref(withFilter(f, "plan", "tourism"))).toBe(
      "/projects?village=bioche&plan=tourism&status=idea",
    );
  });
});

describe("filterProjects", () => {
  it("matches every filter given; a project in several villages matches each", () => {
    expect(filterProjects(projects, { village: "dublanc" }).map((p) => p.name)).toEqual([
      "Power",
      "Bakery",
    ]);
    expect(
      filterProjects(projects, { village: "bioche", status: "idea" }).map((p) => p.name),
    ).toEqual(["Idea"]);
    expect(filterProjects(projects, {})).toHaveLength(4);
    expect(filterProjects(projects, { plan: "tourism" })).toEqual([]);
  });

  it("counts each choice with the other filters applied", () => {
    const counts = countBy(projects, { village: "bioche", status: "idea" }, "village", [
      "colihaut",
      "dublanc",
      "bioche",
    ]);
    expect(Object.fromEntries(counts)).toEqual({ colihaut: 0, dublanc: 0, bioche: 1 });
    const byStatus = countBy(projects, { village: "bioche" }, "status", [
      "in_progress",
      "idea",
      "advocating",
    ]);
    expect(Object.fromEntries(byStatus)).toEqual({ in_progress: 1, idea: 1, advocating: 0 });
  });
});

describe("byStatusThenName", () => {
  it("puts live work first and finished work last", () => {
    const list = [
      { name: "B", status: "completed" as const },
      { name: "Z", status: "in_progress" as const },
      { name: "A", status: "in_progress" as const },
      { name: "C", status: "advocating" as const },
    ];
    expect(list.sort(byStatusThenName).map((p) => p.name)).toEqual(["A", "Z", "C", "B"]);
  });
});

describe("projectMoney and fundedShare", () => {
  it("sums approved money like every other money box", () => {
    const m = projectMoney(
      [
        { direction: "in", method: "cash", amountCents: 200_000, feesCents: 0 },
        { direction: "in", method: "bank_transfer", amountCents: 50_000, feesCents: 1_500 },
        { direction: "out", method: "cheque", amountCents: 80_000, feesCents: 0 },
        { direction: "in", method: "in_kind", amountCents: 35_000, feesCents: 0 },
      ],
      500_000,
    );
    expect(m).toMatchObject({
      raisedCents: 250_000,
      spentCents: 81_500,
      balanceCents: 168_500,
      inKindCents: 35_000,
      budgetCents: 500_000,
    });
  });

  it("shows raised of budget, never claiming the goal early", () => {
    expect(fundedShare(200_000, 500_000)).toEqual({ percent: 40, over: false });
    expect(fundedShare(499_999, 500_000)).toEqual({ percent: 99, over: false });
    expect(fundedShare(500_000, 500_000)).toEqual({ percent: 100, over: false });
    expect(fundedShare(600_000, 500_000)).toEqual({ percent: 100, over: true });
    expect(fundedShare(1, 500_000)).toEqual({ percent: 1, over: false });
    expect(fundedShare(0, 500_000)).toEqual({ percent: 0, over: false });
  });

  it("has no bar without a budget", () => {
    expect(fundedShare(10_000, null)).toBeNull();
    expect(fundedShare(10_000, 0)).toBeNull();
  });
});

describe("volunteerTotals", () => {
  it("adds turn-outs and hours across sessions", () => {
    expect(
      volunteerTotals([
        { peopleCount: 12, hours: 36 },
        { peopleCount: 5, hours: 7.5 },
      ]),
    ).toEqual({ sessions: 2, turnouts: 17, hours: 43.5 });
    expect(volunteerTotals([])).toEqual({ sessions: 0, turnouts: 0, hours: 0 });
  });

  it("says hours plainly", () => {
    expect(hoursLabel(1)).toBe("1 hour");
    expect(hoursLabel(36)).toBe("36 hours");
    expect(hoursLabel(7.5)).toBe("7.5 hours");
  });
});
