import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "./db";
import type { EventType } from "./events";
import type { Village } from "./places";
import { PUBLIC_DATA_TAG } from "./public-data";

// The events page's read. Approved events only, and never who sent an event in or who
// approved it. Cached for about a minute and dropped by revalidateTag(PUBLIC_DATA_TAG).
// Call only after `await connection()`.

export type PublicEvent = {
  slug: string;
  title: string;
  description: string | null;
  type: EventType;
  startsAt: Date;
  endsAt: Date | null;
  place: string;
  village: Village | null;
  audience: string | null;
  organiser: string;
  contactName: string | null;
  contactPhone: string | null;
  isFree: boolean;
  recap: string | null;
  isSample: boolean;
};

const select = {
  slug: true,
  title: true,
  description: true,
  type: true,
  startsAt: true,
  endsAt: true,
  place: true,
  village: true,
  audience: true,
  organiser: true,
  contactName: true,
  contactPhone: true,
  isFree: true,
  recap: true,
  isSample: true,
} as const;

/** How many past events to show (the newest). */
export const PAST_EVENTS_SHOWN = 12;

/**
 * Events still to come, plus the most recent past ones. The page splits them again with
 * splitEvents() at request time, since this list may be a minute old.
 */
export async function getEventsList(): Promise<PublicEvent[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(PUBLIC_DATA_TAG);
  const db = getDb();
  const now = new Date();
  const [ahead, past] = await Promise.all([
    db.event.findMany({
      where: { approved: true, OR: [{ startsAt: { gte: now } }, { endsAt: { gte: now } }] },
      orderBy: { startsAt: "asc" },
      take: 60,
      select,
    }),
    db.event.findMany({
      where: {
        approved: true,
        startsAt: { lt: now },
        OR: [{ endsAt: null }, { endsAt: { lt: now } }],
      },
      orderBy: { startsAt: "desc" },
      take: PAST_EVENTS_SHOWN,
      select,
    }),
  ]);
  return [...ahead, ...past];
}
