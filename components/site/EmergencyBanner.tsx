import { connection } from "next/server";
import { Suspense } from "react";
import { Banner, Link } from "@/components/ui";
import { formatDateTime } from "@/lib/dates";
import { getSiteSettings } from "@/lib/site-settings";
import { EMERGENCY_HREF, whatsAppChannelUrl } from "@/lib/site";

/**
 * Across every public page while the admin has emergency mode on. Streams in after the
 * page shell, so a slow or missing database never holds the page up (or breaks it).
 */
export function EmergencyBanner() {
  return (
    <Suspense fallback={null}>
      <EmergencyNotice />
    </Suspense>
  );
}

async function EmergencyNotice() {
  await connection();
  let settings;
  try {
    settings = await getSiteSettings();
  } catch (error) {
    console.error("Emergency banner: could not read site settings", error);
    return null;
  }
  if (!settings?.emergencyMode) return null;

  const channel = whatsAppChannelUrl();
  return (
    <Banner
      variant="emergency"
      title="Emergency update"
      action={
        channel ? (
          <p>
            If this site goes down, updates continue on the{" "}
            <Link href={channel} external className="text-white">
              WhatsApp channel
            </Link>
            .
          </p>
        ) : null
      }
    >
      <p className="max-w-[65ch] whitespace-pre-line">{settings.emergencyMessage}</p>
      <p className="mt-2">
        {/* Plain HTML outside the app, so a plain link (a full page load). */}
        <a
          href={EMERGENCY_HREF}
          className="inline-flex min-h-11 items-center font-bold text-white underline decoration-2 underline-offset-[0.2em]"
        >
          Shelters, emergency numbers, roads and supplies
        </a>
      </p>
      <p className="mt-2 text-sm">
        Posted{" "}
        <time dateTime={settings.updatedAt.toISOString()}>
          {formatDateTime(settings.updatedAt)}
        </time>
      </p>
    </Banner>
  );
}
