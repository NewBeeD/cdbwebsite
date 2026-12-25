import type { Metadata } from "next";
import { Suspense } from "react";
import { EventCalendar } from "@/components/events/EventCalendar";
import { SectionLoading } from "@/components/home/Section";
import { Kweyol, PageFoot, PageHeader } from "@/components/site";
import { ButtonLink } from "@/components/ui";
import { PlusIcon } from "@/components/ui/icons";
import { SUBMIT_EVENT_PATH } from "@/lib/events";
import { KWEYOL } from "@/lib/kweyol";
import { pageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Events",
  description:
    "What's on in Colihaut, Dublanc (including Syndicate) and Bioche: days of service, sport, church, market days, meetings and more. A list, a month view and the plan for the year.",
  path: "/events",
});

/** When the words on this page last changed. Update it when you edit the copy. */
const COPY_UPDATED = "2026-12-25";

/**
 * The events calendar (plan, section 7): list, month and year views with village and type
 * filters, all in the URL (so the view and filters stream in). "Submit your event" sits in
 * the static shell.
 */
export default function EventsPage({ searchParams }: PageProps<"/events">) {
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Events" }]}
        kicker={<Kweyol phrase={KWEYOL.together} />}
        title="Events"
        lead="What's on in the three villages, all year round. Add any event to your phone's calendar, or send it to a friend on WhatsApp."
      >
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
          <ButtonLink href={SUBMIT_EVENT_PATH} variant="secondary">
            <PlusIcon size={18} />
            Submit your event
          </ButtonLink>
          <p className="max-w-[45ch] text-ink-muted">
            For village councils, clubs and churches. We check each one before it shows.
          </p>
        </div>
      </PageHeader>
      <Suspense fallback={<SectionLoading what="events" className="min-h-72" />}>
        <EventCalendar searchParams={searchParams} />
      </Suspense>
      <PageFoot
        path="/events"
        shareText={`Events: ${SITE.name}`}
        sources={["events"]}
        contentUpdated={COPY_UPDATED}
      />
    </>
  );
}
