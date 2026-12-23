import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "./db";
import { whatsAppChannelUrl } from "./site";

/** Tag for updateTag() when the admin changes site settings (emergency mode, WhatsApp link). */
export const SITE_SETTINGS_TAG = "site-settings";

export type PublicSiteSettings = {
  emergencyMode: boolean;
  emergencyMessage: string | null;
  /** The WhatsApp channel link set in the admin (null: use the deploy-time one). */
  whatsappUrl: string | null;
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
    select: { emergencyMode: true, emergencyMessage: true, whatsappUrl: true, updatedAt: true },
  });
  return row;
}

/**
 * The WhatsApp channel link: the one saved in the admin, else NEXT_PUBLIC_WHATSAPP_CHANNEL_URL,
 * else null (the button is hidden). Never fails: a database problem falls back to the env.
 * Call only after `await connection()`.
 */
export async function getWhatsAppChannelUrl(): Promise<string | null> {
  try {
    const settings = await getSiteSettings();
    if (settings?.whatsappUrl) return settings.whatsappUrl;
  } catch (error) {
    console.error("Could not read the WhatsApp link from site settings", error);
  }
  return whatsAppChannelUrl();
}
