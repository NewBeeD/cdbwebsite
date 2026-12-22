import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "./db";
import { GIVING_STATUSES, type GivingProject } from "./donate";
import { STATUS_ORDER } from "./projects";
import { PUBLIC_DATA_TAG } from "./public-data";

/**
 * Projects open for gifts: being planned, seeking funds or under way, and kept in the
 * campaign's books (the Fund's projects take gifts once the Fund is set up). Cached for
 * about a minute. Call only after `await connection()`.
 */
export async function getGivingProjects(): Promise<GivingProject[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(PUBLIC_DATA_TAG);
  const rows = await getDb().project.findMany({
    where: { status: { in: [...GIVING_STATUSES] }, bucket: { not: "fund" } },
    select: { slug: true, name: true, status: true },
  });
  return rows.sort(
    (a, b) =>
      STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) ||
      a.name.localeCompare(b.name, "en"),
  );
}
