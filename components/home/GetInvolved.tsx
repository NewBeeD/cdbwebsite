import { connection } from "next/server";
import { Suspense } from "react";
import { Kweyol } from "@/components/site";
import { ButtonLink, buttonClasses } from "@/components/ui";
import { ExternalIcon, WhatsAppIcon } from "@/components/ui/icons";
import { KWEYOL } from "@/lib/kweyol";
import { getWhatsAppChannelUrl } from "@/lib/site-settings";
import { SITE } from "@/lib/site";

/** Get involved, Donate, Join WhatsApp updates: the three ways in. */
export function GetInvolved() {
  return (
    <section aria-labelledby="involved-title">
      <h2 id="involved-title" className="display text-3xl text-night">
        Get involved
      </h2>
      <p className="mt-0.5 text-ink-muted">
        <Kweyol phrase={KWEYOL.together} className="font-semibold" />
      </p>
      <p className="mt-3 max-w-[60ch]">
        {SITE.villagesLine} Lend a hand on a day of service, give to a project, or get the news on
        WhatsApp.
      </p>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        {/* Phase 1: volunteering sits on the Donate page until its own page (Phase 2). */}
        <ButtonLink href="/donate#get-involved">Get involved</ButtonLink>
        <ButtonLink href="/donate" variant="secondary">
          Donate
        </ButtonLink>
        {/* The link is set in the admin (site settings), so it streams in after the page. */}
        <Suspense fallback={null}>
          <JoinWhatsApp />
        </Suspense>
      </div>
    </section>
  );
}

async function JoinWhatsApp() {
  await connection();
  const channel = await getWhatsAppChannelUrl();
  if (!channel) return null;
  return (
    <a href={channel} rel="noopener noreferrer" className={buttonClasses("secondary")}>
      <WhatsAppIcon />
      Join WhatsApp updates
      <ExternalIcon size={14} />
      <span className="sr-only"> (opens WhatsApp)</span>
    </a>
  );
}
