import type { Metadata } from "next";
import { Banner } from "@/components/ui";
import { requireStaff } from "@/lib/auth/staff";
import { getSettingsAdmin } from "@/lib/content-admin.server";
import { formatDateTime } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { whatsAppChannelUrl } from "@/lib/site";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: "Site settings" };

/** Emergency mode, its message, and the WhatsApp link. Admin only (and in the database). */
export default async function SettingsPage() {
  await requireStaff("settings");
  const settings = await getSettingsAdmin();
  const by = settings?.updatedById
    ? await getDb().user.findUnique({
        where: { id: settings.updatedById },
        select: { displayName: true },
      })
    : null;
  const envLink = whatsAppChannelUrl();

  return (
    <main className="flex flex-col gap-6">
      <header>
        <h1 className="text-3xl font-bold">Site settings</h1>
        {settings ? (
          <p className="mt-1 text-sm text-ink-muted">
            Last changed {formatDateTime(settings.updatedAt)}
            {by ? ` by ${by.displayName}` : ""}.
          </p>
        ) : null}
      </header>
      {settings?.emergencyMode ? (
        <Banner variant="emergency" title="Emergency mode is ON.">
          The banner shows on every page.
        </Banner>
      ) : null}
      {!settings?.whatsappUrl && envLink ? (
        <p className="max-w-[65ch] text-sm text-ink-muted">
          No link saved here, so the site uses the one set when it was deployed: {envLink}
        </p>
      ) : null}
      <SettingsForm
        initial={{
          emergencyMode: settings?.emergencyMode ?? false,
          emergencyMessage: settings?.emergencyMessage ?? null,
          whatsappUrl: settings?.whatsappUrl ?? null,
        }}
      />
    </main>
  );
}
