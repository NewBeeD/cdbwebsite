import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "./db";

/** Tag for revalidateTag() when the admin changes emergency mode (Prompt 4.4). */
export const SITE_SETTINGS_TAG = "site-settings";

export type PublicSiteSettings = {
  emergencyMode: boolean;
  emergencyMessage: string | null;
  updatedAt: Date;
};

/**
 * The single site_settings row. Cached for a minute (and dropped at once by
 * revalidateTag), so a storm-day rush of visitors doesn't each hit the database.
 * Call it only after `await connection()`: it must never run at build time.
 */
export async function getSiteSettings(): Promise<PublicSiteSettings | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(SITE_SETTINGS_TAG);
  const row = await getDb().siteSettings.findUnique({
    where: { id: 1 },
    select: { emergencyMode: true, emergencyMessage: true, updatedAt: true },
  });
  return row;
}
