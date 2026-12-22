import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "./db";
import { latestChangeSql, type PageDataSource } from "./last-updated";

/** Tag to drop every cached "Last updated" date after an admin change. */
export const LAST_UPDATED_TAG = "last-updated";

/**
 * The newest public change across `sources`, or null when there is no data yet.
 * Call only after `await connection()`.
 */
export async function getLatestChange(sources: readonly PageDataSource[]): Promise<Date | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(LAST_UPDATED_TAG);
  const rows = await getDb().$queryRawUnsafe<{ latest: Date | null }[]>(latestChangeSql(sources));
  return rows[0]?.latest ?? null;
}
