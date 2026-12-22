import type { Metadata } from "next";
import { Suspense } from "react";
import { EventList } from "@/components/events/EventList";
import { SectionLoading } from "@/components/home/Section";
import { Kweyol, PageFoot, PageHeader } from "@/components/site";
import { Link } from "@/components/ui";
import { KWEYOL } from "@/lib/kweyol";
import { pageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Events",
  description:
    "What's on in Colihaut, Dublanc (including Syndicate) and Bioche: days of service, sport, meetings and more, with an add-to-calendar link for each.",
  path: "/events",
});

/** When the words on this page last changed. Update it when you edit the copy. */
const COPY_UPDATED = "2026-12-22";

/**
 * Events (plan, section 7), the simple Phase 1 list: what's coming up and what has
 * happened. The calendar view, filters and "Submit your event" come in Phase 2.
 */
export default function EventsPage() {
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Events" }]}
        kicker={<Kweyol phrase={KWEYOL.together} />}
        title="Events"
        lead="What's on in the three villages. Add any event to your phone's calendar, or send it to a friend on WhatsApp."
      />
      <Suspense fallback={<SectionLoading what="events" className="min-h-72" />}>
        <EventList />
      </Suspense>
      <p className="mt-12 max-w-[65ch] rounded-md border-2 border-rule-soft px-4 py-3">
        <strong>Running an event?</strong> Village councils, clubs and churches can{" "}
        <Link href="/contact" prefetch={false}>
          send us the details
        </Link>
        . We add it once it is confirmed.
      </p>
      <PageFoot
        path="/events"
        shareText={`Events: ${SITE.name}`}
        sources={["events"]}
        contentUpdated={COPY_UPDATED}
      />
    </>
  );
}
