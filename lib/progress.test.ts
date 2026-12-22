import { describe, expect, it } from "vitest";
import { computeProgress, summariseProgress, type Milestone } from "./progress";

const m = (done: boolean, weight?: number): Milestone => ({ title: "step", done, weight });

describe("computeProgress", () => {
  it("uses equal shares when weights are missing", () => {
    const p = computeProgress([m(true), m(true), m(true), m(false), m(false)]);
    expect(p).toMatchObject({ percent: 60, done: 3, total: 5, weighted: false });
    expect(p.shares).toEqual([20, 20, 20, 20, 20]);
  });

  it("weights steps when every milestone has a weight", () => {
    const p = computeProgress([m(true, 1), m(false, 3)]);
    expect(p).toMatchObject({ percent: 25, weighted: true });
  });

  it("falls back to equal shares if any weight is missing", () => {
    const p = computeProgress([m(true, 1), m(false)]);
    expect(p).toMatchObject({ percent: 50, weighted: false });
  });

  it("never shows 100% before the last step is done", () => {
    const steps = [...Array.from({ length: 199 }, () => m(true)), m(false)];
    expect(computeProgress(steps).percent).toBe(99);
  });

  it("never shows 0% once a step is done", () => {
    const steps = [m(true), ...Array.from({ length: 299 }, () => m(false))];
    expect(computeProgress(steps).percent).toBe(1);
  });

  it("handles no milestones", () => {
    expect(computeProgress([])).toMatchObject({ percent: 0, total: 0 });
    expect(summariseProgress(computeProgress([]))).toBe("No milestones set yet");
  });

  it("explains itself", () => {
    expect(summariseProgress(computeProgress([m(true), m(false)]))).toBe("1 of 2 milestones done");
    expect(summariseProgress(computeProgress([m(true, 2), m(false, 1)]))).toBe(
      "1 of 2 milestones done, weighted by size of each step",
    );
  });
});
