import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "./db";
import { getEventsList, type PublicEvent } from "./events.server";
import { LAST_UPDATED_TAG } from "./last-updated.server";
import type { Village } from "./places";
import { getTrackerProjects, type TrackerProject } from "./projects.server";
import { PUBLIC_DATA_TAG } from "./public-data";
import { publicPhotoWhere, type PublicPhoto } from "./public-photos";
import { VILLAGE_LATEST_CHANGE_SQL } from "./villages";

// A village page's reads (plan, section 9): only that village's public data. Projects and
// events reuse the tracker's and the events page's cached lists. Cached for about a minute
// and dropped by revalidateTag(PUBLIC_DATA_TAG). Call only after `await connection()`.

/** How many posts and photos a village page shows. */
export const VILLAGE_UPDATES_SHOWN = 5;
export const VILLAGE_PHOTOS_SHOWN = 6;

export type VillageUpdate = {
  slug: string;
  title: string;
  body: string;
  publishedAt: Date;
  isSample: boolean;
  hasVideo: boolean;
  project: { slug: string; name: string } | null;
  photos: PublicPhoto[];
};

export type VillagePhoto = PublicPhoto & { project: { slug: string; name: string } | null };

/** The village's projects, live work first (a project in several villages is in each). */
export async function getVillageProjects(village: Village): Promise<TrackerProject[]> {
  return (await getTrackerProjects()).filter((p) => p.villages.includes(village));
}

/** Approved events held in the village (upcoming and recent past). */
export async function getVillageEvents(village: Village): Promise<PublicEvent[]> {
  return (await getEventsList()).filter((e) => e.village === village);
}

/** Published posts tagged with the village, or about one of its projects. Newest first. */
export async function getVillageUpdates(village: Village): Promise<VillageUpdate[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(PUBLIC_DATA_TAG);
  const rows = await getDb().update.findMany({
    where: {
      status: "published",
      publishedAt: { not: null },
      OR: [{ villages: { has: village } }, { project: { villages: { has: village } } }],
    },
    orderBy: { publishedAt: "desc" },
    take: VILLAGE_UPDATES_SHOWN,
    select: {
      slug: true,
      title: true,
      body: true,
      publishedAt: true,
      isSample: true,
      videoUrl: true,
      project: { select: { slug: true, name: true } },
      photos: {
        where: publicPhotoWhere(),
        orderBy: { createdAt: "asc" },
        select: { id: true, caption: true },
      },
    },
  });
  return rows.flatMap(({ videoUrl, ...r }) =>
    r.publishedAt ? [{ ...r, publishedAt: r.publishedAt, hasVideo: videoUrl !== null }] : [],
  );
}

/** The newest public photos from the village's projects (consent checked on read). */
export async function getVillagePhotos(village: Village): Promise<VillagePhoto[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(PUBLIC_DATA_TAG);
  return getDb().document.findMany({
    where: { ...publicPhotoWhere(), project: { villages: { has: village } } },
    orderBy: [{ takenOn: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
    take: VILLAGE_PHOTOS_SHOWN,
    select: { id: true, caption: true, project: { select: { slug: true, name: true } } },
  });
}

/** The newest public change to anything the village page shows, or null. */
export async function getVillageLatestChange(village: Village): Promise<Date | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(PUBLIC_DATA_TAG, LAST_UPDATED_TAG);
  const rows = await getDb().$queryRawUnsafe<{ latest: Date | null }[]>(
    VILLAGE_LATEST_CHANGE_SQL,
    village,
  );
  return rows[0]?.latest ?? null;
}
