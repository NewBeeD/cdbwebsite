/**
 * Which projects lead the home page: the live ones, busiest first.
 * Pure, so the choice can be tested without a database.
 */

import type { DbProjectStatus } from "./places";

/** How many project cards the home page shows (the plan asks for 3 to 4). */
export const HOME_PROJECT_COUNT = 4;

/**
 * Live statuses, in the order they lead the page: work happening now, then money being
 * raised, then pressure on government, then plans, then pauses (shown with their reason).
 * Ideas and completed projects wait on the Projects page.
 */
export const HOME_STATUS_ORDER: readonly DbProjectStatus[] = [
  "in_progress",
  "seeking_funds",
  "advocating",
  "planning",
  "on_hold",
];

export type ProjectForHome = {
  status: DbProjectStatus;
  bucket: "campaign" | "fund" | "restricted";
  /** The newest change to the project, its milestones or its actions. */
  lastActivity: Date;
};

/**
 * Live projects, campaign and restricted only: the Fund's projects appear in the Fund's
 * own section, so its work never looks like the campaign's. Ties go to the most recent
 * activity.
 */
export function pickHomeProjects<T extends ProjectForHome>(
  projects: readonly T[],
  count = HOME_PROJECT_COUNT,
): T[] {
  const rank = (s: DbProjectStatus) => HOME_STATUS_ORDER.indexOf(s);
  return projects
    .filter((p) => p.bucket !== "fund" && rank(p.status) >= 0)
    .sort(
      (a, b) =>
        rank(a.status) - rank(b.status) || b.lastActivity.getTime() - a.lastActivity.getTime(),
    )
    .slice(0, count);
}
