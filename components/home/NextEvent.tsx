import { connection } from "next/server";
import { Suspense } from "react";
import { buttonClasses, EmptyState, Link, SampleTag } from "@/components/ui";
import { CalendarIcon, ClockIcon, PinIcon } from "@/components/ui/icons";
import { getUpcomingEvents } from "@/lib/home.server";
import { eventFacts, eventPath, eventWhenText, eventWhere, isStillAhead } from "@/lib/events";
import { HomeSection, SectionLoading, SectionUnavailable } from "./Section";

/** The next approved event, with "Add to calendar" (an .ics file every phone understands). */
export function NextEvent() {
  return (
    <HomeSection
      id="next-event"
      title="Next event"
      action={
        <Link href="/events" className="min-h-11 items-center">
          All events
        </Link>
      }
    >
      <Suspense fallback={<SectionLoading what="next event" className="min-h-48" />}>
        <EventBox />
      </Suspense>
    </HomeSection>
  );
}

async function EventBox() {
  await connection();
  let events;
  try {
    events = await getUpcomingEvents();
  } catch (error) {
    console.error("Home: could not load events", error);
    return <SectionUnavailable what="next event" />;
  }

  // The list is cached for a minute or so: skip any event that has ended since.
  const now = new Date();
  const event = events.find((e) => isStillAhead(e, now));

  if (!event) {
    return (
      <EmptyState title="No events planned just now" icon={<CalendarIcon size={28} />}>
        New events show here as soon as they are confirmed. Clubs, churches and village councils can
        send theirs in.
      </EmptyState>
    );
  }

  const where = eventWhere(event.place, event.village);

  return (
    <article className="flex flex-1 flex-col gap-3 rounded-md border-2 border-rule-soft bg-ground p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-lg leading-snug font-bold text-balance">
          <Link href={eventPath(event.slug)} className="text-ink">
            {event.title}
          </Link>
        </h3>
        {event.isSample ? <SampleTag /> : null}
      </div>
      <ul className="space-y-1.5">
        <li className="flex items-start gap-2">
          <ClockIcon size={18} className="mt-0.5 shrink-0 text-ink-muted" />
          <span className="sr-only">When: </span>
          <time dateTime={event.startsAt.toISOString()} className="font-semibold">
            {eventWhenText(event)}
          </time>
        </li>
        <li className="flex items-start gap-2">
          <PinIcon size={18} className="mt-0.5 shrink-0 text-ink-muted" />
          <span>
            <span className="sr-only">Where: </span>
            {where}
          </span>
        </li>
      </ul>
      <p className="text-sm text-ink-muted">{eventFacts(event)}</p>
      {event.description ? <p className="text-pretty">{event.description}</p> : null}
      {event.dateToConfirm ? null : (
        <div className="mt-auto pt-1">
          <a
            href={`/events/${event.slug}/calendar.ics`}
            download={`${event.slug}.ics`}
            className={buttonClasses("secondary", "sm")}
          >
            <CalendarIcon size={18} />
            Add to my calendar
          </a>
        </div>
      )}
    </article>
  );
}
