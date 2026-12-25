import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { UpdatePhotos } from "@/components/content/UpdatePhotos";
import { EventActions, EventContact, EventFactsList } from "@/components/events/EventCards";
import { SectionLoading, SectionUnavailable } from "@/components/home/Section";
import { PageFoot, PageHeader } from "@/components/site";
import { Banner, Link, SampleTag, Tag } from "@/components/ui";
import {
  dominicaMonth,
  EVENT_TYPE_LABELS,
  eventPath,
  eventsHref,
  eventWhenText,
  isStillAhead,
} from "@/lib/events";
import { getEventPage, type PublicEventPage } from "@/lib/events.server";
import { pageMetadata } from "@/lib/metadata";

export async function generateMetadata({ params }: PageProps<"/events/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  await connection();
  const path = eventPath(slug);
  try {
    const event = await getEventPage(slug);
    if (event) {
      return pageMetadata({
        title: event.title,
        description: `${eventWhenText(event)}. ${event.place}. ${event.description ?? `Organised by ${event.organiser}.`}`,
        path,
      });
    }
  } catch (error) {
    console.error("Event page: could not load the title", error);
  }
  return pageMetadata({ title: "Event", path });
}

/**
 * One event's own page (plan, section 7): when, where (with a map link), who it is for,
 * who to ask, "Add to my calendar" and "Share on WhatsApp"; once it has happened, its recap
 * and photos. Events live in the database, so the page streams in.
 */
export default function EventPage({ params }: PageProps<"/events/[slug]">) {
  return (
    <Suspense fallback={<SectionLoading what="event" className="min-h-96" />}>
      {params.then(({ slug }) => (
        <EventContent slug={slug} />
      ))}
    </Suspense>
  );
}

async function EventContent({ slug }: { slug: string }) {
  await connection();
  let event: PublicEventPage | null;
  try {
    event = await getEventPage(slug);
  } catch (error) {
    console.error(`Event ${slug}: could not load`, error);
    return <SectionUnavailable what="event" />;
  }
  if (!event) notFound();

  const ahead = isStillAhead(event, new Date());
  const path = eventPath(event.slug);

  return (
    <>
      <PageHeader
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Events", href: "/events" },
          { label: event.title },
        ]}
        kicker={
          <span className="flex flex-wrap items-center gap-2">
            <Tag>{EVENT_TYPE_LABELS[event.type]}</Tag>
            {ahead ? null : <Tag>Happened</Tag>}
            {event.dateToConfirm ? <Tag>Date to be confirmed</Tag> : null}
            {event.isSample ? <SampleTag /> : null}
          </span>
        }
        title={event.title}
      />

      {event.isSample ? (
        <Banner variant="warning" title="Sample event, not real" className="mb-8">
          This event is test data, so you can see how the calendar works. Its names and dates are
          made up.
        </Banner>
      ) : null}

      <div className="grid gap-8 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex flex-col gap-5">
          <EventFactsList event={event} map />
          {event.description ? (
            <p className="max-w-[65ch] text-lg text-pretty">{event.description}</p>
          ) : null}
          <EventContact event={event} />
          {event.dateToConfirm ? (
            <p className="max-w-[60ch] rounded-md border-2 border-rule-soft px-4 py-3">
              The day may still change. We will put the confirmed day and time here, so check back
              before you go.
            </p>
          ) : null}
          {ahead ? <EventActions event={event} /> : null}
        </div>

        {!ahead ? (
          <section aria-labelledby="recap-title" className="flex flex-col gap-3">
            <h2 id="recap-title" className="text-2xl font-bold">
              How it went
            </h2>
            {event.recap ? (
              <p className="max-w-[65ch] text-pretty">{event.recap}</p>
            ) : (
              <p className="text-ink-muted">The recap is still to be written.</p>
            )}
          </section>
        ) : null}
      </div>

      {event.photos.length ? (
        <section aria-labelledby="photos-title" className="mt-10">
          <h2 id="photos-title" className="mb-4 text-2xl font-bold">
            Photos
          </h2>
          <UpdatePhotos photos={event.photos} fallbackAlt="Photo from this event" />
        </section>
      ) : null}

      <p className="mt-10 flex flex-wrap gap-x-6 gap-y-1">
        <Link href="/events" className="min-h-11 items-center">
          Back to every event
        </Link>
        <Link
          href={eventsHref({ view: "month", month: dominicaMonth(event.startsAt) })}
          className="min-h-11 items-center"
        >
          See the rest of that month
        </Link>
      </p>

      <PageFoot
        path={path}
        shareText={`${event.title}: ${eventWhenText(event)}`}
        contentUpdated={event.updatedAt}
      />
    </>
  );
}
