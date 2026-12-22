import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { ProjectCardData } from "@/components/projects/ProjectCard";
import { dbDay } from "./dates";
import { getDb } from "./db";
import type { PlanSlug } from "./manifesto";
import type { DbProjectStatus } from "./places";
import { PUBLIC_DATA_TAG } from "./public-data";

/** Live work first, then what is still being prepared, then what is finished. */
const STATUS_ORDER: readonly DbProjectStatus[] = [
  "in_progress",
  "advocating",
  "seeking_funds",
  "planning",
  "on_hold",
  "idea",
  "completed",
];

export type LinkedProject = ProjectCardData & {
  /** "fund" projects keep their money in the Fund's own books. */
  bucket: "campaign" | "fund" | "restricted";
};

/**
 * The tracker's projects that belong to one plan (`projects.plan_slug`), for the plan's
 * "Linked projects" list. Cached for about a minute; dropped by revalidateTag(PUBLIC_DATA_TAG).
 * Call only after `await connection()`.
 */
export async function getPlanProjects(slug: PlanSlug): Promise<LinkedProject[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(PUBLIC_DATA_TAG);
  const rows = await getDb().project.findMany({
    where: { planSlug: slug },
    orderBy: { name: "asc" },
    select: {
      slug: true,
      name: true,
      villages: true,
      place: true,
      status: true,
      holdReason: true,
      summary: true,
      bucket: true,
      isSample: true,
      milestones: {
        orderBy: { position: "asc" },
        select: { title: true, done: true, weight: true, doneOn: true },
      },
      advocacyActions: {
        orderBy: { takenOn: "desc" },
        select: { summary: true, takenOn: true },
      },
    },
  });
  const rank = (s: DbProjectStatus) => STATUS_ORDER.indexOf(s);
  return rows
    .sort((a, b) => rank(a.status) - rank(b.status))
    .map((r) => ({
      slug: r.slug,
      name: r.name,
      villages: r.villages,
      place: r.place,
      status: r.status,
      holdReason: r.holdReason,
      summary: r.summary,
      bucket: r.bucket,
      isSample: r.isSample,
      milestones: r.milestones.map((m) => ({
        title: m.title,
        done: m.done,
        weight: m.weight,
        doneOn: m.doneOn ? dbDay(m.doneOn) : null,
      })),
      actions: r.advocacyActions.map((a) => ({ title: a.summary, date: dbDay(a.takenOn) })),
    }));
}
