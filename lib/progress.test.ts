import { describe, expect, it } from "vitest";
import {
  computeProgress,
  explainProgress,
  isWeighted,
  summariseProgress,
  type Milestone,
} from "./progress";

const m = (done: boolean, weight?: number | null, title = "step"): Milestone => ({
  title,
  done,
  weight,
});

describe("computeProgress", () => {
  it("uses equal shares when weights are missing", () => {
    const p = computeProgress([m(true), m(true), m(true), m(false), m(false)]);
    expect(p).toMatchObject({ percent: 60, done: 3, total: 5, weighted: false });
    expect(p.shares).toEqual([20, 20, 20, 20, 20]);
  });

  it("weights steps when every milestone has a weight", () => {
    const p = computeProgress([m(true, 1), m(false, 3)]);
    expect(p).toMatchObject({ percent: 25, weighted: true });
    expect(p.shares).toEqual([25, 75]);
  });

  it("follows the plan's example: fencing 30%, floor 40%, the rest 30%", () => {
    const p = computeProgress([
      m(true, 30),
      m(false, 40),
      m(false, 10),
      m(false, 10),
      m(false, 10),
    ]);
    expect(p.percent).toBe(30);
    expect(computeProgress([m(true, 30), m(true, 40), m(false, 30)]).percent).toBe(70);
  });

  it("falls back to equal shares if any weight is missing", () => {
    const p = computeProgress([m(true, 1), m(false)]);
    expect(p).toMatchObject({ percent: 50, weighted: false });
  });

  it("ignores weights that are zero, negative or not numbers", () => {
    expect(isWeighted([m(true, 0), m(false, 2)])).toBe(false);
    expect(isWeighted([m(true, -1), m(false, 2)])).toBe(false);
    expect(isWeighted([m(true, Number.NaN), m(false, 2)])).toBe(false);
    expect(isWeighted([m(true, null), m(false, 2)])).toBe(false);
    expect(computeProgress([m(true, 0), m(false, 2)])).toMatchObject({
      percent: 50,
      weighted: false,
    });
  });

  it("shares always add up to the whole bar", () => {
    const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
    expect(sum(computeProgress([m(true, 1), m(false, 2), m(false, 4)]).shares)).toBeCloseTo(100);
    expect(sum(computeProgress([m(true), m(false), m(false)]).shares)).toBeCloseTo(100);
  });

  it("rounds to the nearest whole percent", () => {
    expect(computeProgress([m(true), m(false), m(false)]).percent).toBe(33);
    expect(computeProgress([m(true), m(true), m(false)]).percent).toBe(67);
    expect(
      computeProgress([m(true), m(false), m(false), m(false), m(false), m(false)]).percent,
    ).toBe(17);
  });

  it("shows 100% exactly when everything is done", () => {
    expect(computeProgress([m(true), m(true), m(true)])).toMatchObject({
      percent: 100,
      done: 3,
      total: 3,
    });
    expect(computeProgress([m(true, 2), m(true, 5)]).percent).toBe(100);
  });

  it("shows 0% when nothing is done", () => {
    expect(computeProgress([m(false), m(false)]).percent).toBe(0);
  });

  it("never shows 100% before the last step is done", () => {
    const steps = [...Array.from({ length: 199 }, () => m(true)), m(false)];
    expect(computeProgress(steps).percent).toBe(99);
    // A tiny last step, weighted, still keeps the bar short of 100.
    expect(computeProgress([m(true, 999), m(false, 1)]).percent).toBe(99);
  });

  it("never shows 0% once a step is done", () => {
    const steps = [m(true), ...Array.from({ length: 299 }, () => m(false))];
    expect(computeProgress(steps).percent).toBe(1);
    expect(computeProgress([m(true, 1), m(false, 999)]).percent).toBe(1);
  });

  it("handles no milestones", () => {
    expect(computeProgress([])).toMatchObject({ percent: 0, total: 0, shares: [] });
    expect(summariseProgress(computeProgress([]))).toBe("No milestones set yet");
  });
});

describe("summariseProgress", () => {
  it("explains itself", () => {
    expect(summariseProgress(computeProgress([m(true), m(false)]))).toBe("1 of 2 milestones done");
    expect(summariseProgress(computeProgress([m(true)]))).toBe("1 of 1 milestone done");
    expect(summariseProgress(computeProgress([m(true, 2), m(false, 1)]))).toBe(
      "1 of 2 milestones done, weighted by size of each step",
    );
  });
});

describe("explainProgress", () => {
  it("names every step in order, ticking the done ones", () => {
    const steps = [
      m(true, null, "Fencing"),
      m(true, null, "Floor"),
      m(true, null, "Hoops"),
      m(false, null, "Lights"),
      m(false, null, "Opening"),
    ];
    expect(explainProgress(steps)).toBe(
      "3 of 5 milestones done: Fencing \u2713, Floor \u2713, Hoops \u2713, Lights (not yet), Opening (not yet)",
    );
  });

  it("shows each step's share when weighted", () => {
    expect(explainProgress([m(true, 30, "Fencing"), m(false, 70, "Floor")])).toBe(
      "1 of 2 milestones done: Fencing \u2713 (30%), Floor (not yet) (70%)",
    );
  });

  it("says so when there are no milestones", () => {
    expect(explainProgress([])).toBe("No milestones set yet");
  });
});
