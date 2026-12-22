import { connection } from "next/server";
import { SectionUnavailable } from "@/components/home/Section";
import { buttonClasses, EmptyState, Link, SampleTag, ShareOnWhatsApp, Tag } from "@/components/ui";
import { CalendarIcon, ClockIcon, InfoIcon, PinIcon } from "@/components/ui/icons";
import { formatDate, formatEventWhen } from "@/lib/dates";
import {
  EVENT_TYPE_LABELS,
  eventAnchor,
  eventFacts,
  eventPath,
  eventWhere,
  splitEvents,
} from "@/lib/events";
import { getEventsList, type PublicEvent } from "@/lib/events.server";
import { absoluteUrl } from "@/lib/site";

/**
 * The events list (plan, section 7, Phase 1): upcoming events soonest first, each with
 * "Add to my calendar" and "Share on WhatsApp", then past events with their recaps.
 */
export async function EventList() {
  await connection();
  let events: PublicEvent[];
  try {
    events = await getEventsList();
  } catch (error) {
    console.error("Events: could not load events", error);
    return <SectionUnavailable what="events" />;
  }
  const { upcoming, past } = splitEvents(events, new Date());

  return (
    <>
      <section aria-labelledby="upcoming-title">
        <h2 id="upcoming-title" className="mb-4 text-2xl font-bold">
          Coming up
        </h2>
        {upcoming.length === 0 ? (
          <EmptyState title="No events planned just now" icon={<CalendarIcon size={28} />}>
            New events show here as soon as they are confirmed. Clubs, churches and village councils
            can send theirs in through the{" "}
            <Link href="/contact" prefetch={false}>
              contact form
            </Link>
            .
          </EmptyState>
        ) : (
          <ol className="grid gap-4 md:grid-cols-2">
            {upcoming.map((e) => (
              <li key={e.slug}>
                <UpcomingEvent event={e} />
              </li>
            ))}
          </ol>
        )}
      </section>

      <section aria-labelledby="past-title" className="mt-12">
        <h2 id="past-title" className="text-2xl font-bold">
          Past events
        </h2>
        <p className="mt-1 mb-4 text-ink-muted">What happened, in short. Newest first.</p>
        {past.length === 0 ? (
          <EmptyState title="No past events yet">
            Once an event has happened, it moves here with a short recap.
          </EmptyState>
        ) : (
          <ol className="divide-y-2 divide-rule-soft border-y-2 border-rule-soft">
            {past.map((e) => (
              <li key={e.slug}>
                <PastEvent event={e} />
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}

function UpcomingEvent({ event }: { event: PublicEvent }) {
  return (
    <article
      id={eventAnchor(event.slug)}
      aria-labelledby={`${eventAnchor(event.slug)}-title`}
      className="flex h-full scroll-mt-4 flex-col gap-3 rounded-md border-2 border-rule-soft bg-ground p-4 target:border-action"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Tag>{EVENT_TYPE_LABELS[event.type]}</Tag>
        {event.isSample ? <SampleTag /> : null}
      </div>
      <h3
        id={`${eventAnchor(event.slug)}-title`}
        className="text-xl leading-snug font-bold text-balance"
      >
        {event.title}
      </h3>
      <ul className="space-y-1.5">
        <li className="flex items-start gap-2">
          <ClockIcon size={18} className="mt-0.5 shrink-0 text-ink-muted" />
          <span className="sr-only">When: </span>
          <time dateTime={event.startsAt.toISOString()} className="font-semibold">
            {formatEventWhen(event.startsAt, event.endsAt)}
          </time>
        </li>
        <li className="flex items-start gap-2">
          <PinIcon size={18} className="mt-0.5 shrink-0 text-ink-muted" />
          <span>
            <span className="sr-only">Where: </span>
            {eventWhere(event.place, event.village)}
          </span>
        </li>
        <li className="flex items-start gap-2">
          <InfoIcon size={18} className="mt-0.5 shrink-0 text-ink-muted" />
          <span>{eventFacts(event)}</span>
        </li>
      </ul>
      {event.description ? <p className="text-pretty">{event.description}</p> : null}
      <Contact event={event} />
      <div className="mt-auto flex flex-wrap gap-2 pt-1">
        <a
          href={`/events/${event.slug}/calendar.ics`}
          download={`${event.slug}.ics`}
          className={buttonClasses("secondary", "sm")}
        >
          <CalendarIcon size={18} />
          Add to my calendar
        </a>
        <ShareOnWhatsApp
          url={absoluteUrl(eventPath(event.slug))}
          text={`${event.title}: ${formatEventWhen(event.startsAt, event.endsAt)}, ${eventWhere(event.place, event.village)}`}
          variant="secondary"
          size="sm"
        />
      </div>
    </article>
  );
}

/** Who runs it and who to ask. The organiser's contact is given by them to be public. */
function Contact({ event }: { event: PublicEvent }) {
  const phone = event.contactPhone?.trim();
  const tel = phone ? phone.replace(/[^\d+]/g, "") : null;
  return (
    <p className="text-sm">
      <span className="text-ink-muted">Organised by </span>
      <span className="font-semibold">{event.organiser}</span>
      {event.contactName || phone ? (
        <>
          <span className="text-ink-muted">. Ask </span>
          {event.contactName ? <span className="font-semibold">{event.contactName}</span> : null}
          {event.contactName && phone ? " on " : null}
          {phone && tel ? (
            <a
              href={`tel:${tel}`}
              className="inline-flex min-h-11 items-center font-semibold text-action underline underline-offset-[0.2em]"
            >
              {phone}
            </a>
          ) : null}
        </>
      ) : null}
    </p>
  );
}

function PastEvent({ event }: { event: PublicEvent }) {
  return (
    <article id={eventAnchor(event.slug)} className="scroll-mt-4 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="text-lg leading-snug font-bold text-balance">
          {event.title} {event.isSample ? <SampleTag className="ms-1" /> : null}
        </h3>
        <p className="text-sm text-ink-muted">
          <time dateTime={event.startsAt.toISOString()}>{formatDate(event.startsAt)}</time>
          {" · "}
          {eventWhere(event.place, event.village)}
        </p>
      </div>
      {event.recap ? (
        <p className="mt-2 max-w-[65ch] text-pretty">{event.recap}</p>
      ) : (
        <p className="mt-2 text-ink-muted">The recap is still to be written.</p>
      )}
    </article>
  );
}
