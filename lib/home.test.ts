import { describe, expect, it } from "vitest";
import { pickHomeProjects, type ProjectForHome } from "./home";
import { placeLabel, toDesignStatus } from "./places";

const p = (
  name: string,
  status: ProjectForHome["status"],
  day: number,
  bucket: ProjectForHome["bucket"] = "campaign",
) => ({ name, status, bucket, lastActivity: new Date(Date.UTC(2026, 11, day)) });

describe("pickHomeProjects", () => {
  it("puts work in progress first, then by most recent activity", () => {
    const picked = pickHomeProjects([
      p("plan", "planning", 20),
      p("old work", "in_progress", 1),
      p("press", "advocating", 10),
      p("new work", "in_progress", 15),
      p("raise", "seeking_funds", 5),
    ]);
    expect(picked.map((x) => x.name)).toEqual(["new work", "old work", "raise", "press"]);
  });

  it("leaves out ideas, completed projects and the Fund's projects", () => {
    const picked = pickHomeProjects([
      p("idea", "idea", 20),
      p("done", "completed", 20),
      p("fund", "planning", 20, "fund"),
      p("court", "in_progress", 1, "restricted"),
      p("paused", "on_hold", 1),
    ]);
    expect(picked.map((x) => x.name)).toEqual(["court", "paused"]);
  });

  it("shows at most four by default", () => {
    const many = Array.from({ length: 7 }, (_, i) => p(`p${i}`, "in_progress", i + 1));
    expect(pickHomeProjects(many)).toHaveLength(4);
  });
});

describe("placeLabel", () => {
  it("names one village, a spot inside it, or several villages", () => {
    expect(placeLabel(["bioche"])).toBe("Bioche");
    expect(placeLabel(["dublanc"], "Syndicate")).toBe("Dublanc (Syndicate)");
    expect(placeLabel(["colihaut", "dublanc", "bioche"])).toBe("Colihaut, Dublanc and Bioche");
    expect(placeLabel([])).toBe("All three villages");
    expect(placeLabel([], "Colihaut bay front")).toBe("Colihaut bay front");
  });
});

describe("toDesignStatus", () => {
  it("maps database statuses to the design system's", () => {
    expect(toDesignStatus("seeking_funds")).toBe("seeking-funds");
    expect(toDesignStatus("on_hold")).toBe("on-hold");
    expect(toDesignStatus("advocating")).toBe("advocating");
  });
});
