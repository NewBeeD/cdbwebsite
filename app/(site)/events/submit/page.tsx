import type { Metadata } from "next";
import { SubmitEventForm } from "@/components/events/SubmitEventForm";
import { PageFoot, PageHeader } from "@/components/site";
import { Link } from "@/components/ui";
import { SUBMIT_EVENT_PATH } from "@/lib/events";
import { pageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";
import { turnstileConfig } from "@/lib/turnstile";

export const metadata: Metadata = pageMetadata({
  title: "Submit your event",
  description:
    "Village councils, clubs and churches in Colihaut, Dublanc, Syndicate and Bioche: send in your event for the community calendar. We check each one before it shows.",
  path: SUBMIT_EVENT_PATH,
});

/** When the words on this page last changed. Update it when you edit the copy. */
const COPY_UPDATED = "2026-12-25";

/**
 * "Submit your event" (plan, section 7). The form is in the static shell, so it works
 * without JavaScript. Each event waits, hidden, until staff approve it.
 */
export default function SubmitEventPage() {
  const turnstile = turnstileConfig();
  return (
    <>
      <PageHeader
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Events", href: "/events" },
          { label: "Submit your event" },
        ]}
        title="Submit your event"
        lead="Running something in the constituency? Village councils, clubs, churches and groups can put their events on the community calendar here."
      />

      <div className="grid gap-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-label="Your event">
          <SubmitEventForm turnstileSiteKey={turnstile.enabled ? turnstile.siteKey : null} />
        </section>

        <aside
          aria-labelledby="how-title"
          className="flex flex-col gap-3 lg:sticky lg:top-4 lg:self-start"
        >
          <h2 id="how-title" className="text-xl font-bold">
            What happens next
          </h2>
          <ol className="list-decimal space-y-2 ps-5">
            <li>We read it and, if anything is unclear, call or write to you.</li>
            <li>Once it is checked, it goes on the calendar for everyone to see.</li>
            <li>After the day, we may add a short recap and photos.</li>
          </ol>
          <p className="text-sm text-ink-muted">
            Your name and number stay private. What we keep and why: the{" "}
            <Link href="/policies/privacy">privacy policy</Link>.
          </p>
        </aside>
      </div>

      <PageFoot
        path={SUBMIT_EVENT_PATH}
        shareText={`Submit your event: ${SITE.name}`}
        contentUpdated={COPY_UPDATED}
      />
    </>
  );
}
