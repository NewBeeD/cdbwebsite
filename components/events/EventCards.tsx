import { buttonClasses, Link, SampleTag, ShareOnWhatsApp, Tag } from "@/components/ui";
import { CalendarIcon, ClockIcon, InfoIcon, PinIcon } from "@/components/ui/icons";
import { formatDate, formatTime } from "@/lib/dates";
import {
  EVENT_TYPE_LABELS,
  eventAnchor,
  eventFacts,
  eventMapUrl,
  eventPath,
  eventWhenText,
  eventWhere,
} from "@/lib/events";
import type { PublicEvent } from "@/lib/events.server";
import { absoluteUrl } from "@/lib/site";

// The pieces every events view shares: the full card for what's coming up, the short line
// for past events, and the compact row of the month and year views. Each links to the
// event's own page.

/** "Add to my calendar" (an .ics file every phone understands) and "Share on WhatsApp". */
export function EventActions({ event }: { event: PublicEvent }) {
  return (
    <div className="flex flex-wrap gap-2">
      {event.dateToConfirm ? null : (
        <a
          href={`/events/${event.slug}/calendar.ics`}
          download={`${event.slug}.ics`}
          className={buttonClasses("secondary", "sm")}
        >
          <CalendarIcon size={18} />
          Add to my calendar
        </a>
      )}
      <ShareOnWhatsApp
        url={absoluteUrl(eventPath(event.slug))}
        text={`${event.title}: ${eventWhenText(event)}, ${eventWhere(event.place, event.village)}`}
        variant="secondary"
        size="sm"
      />
    </div>
  );
}

/** When, where (with a map link) and the facts, as an icon list. */
export function EventFactsList({ event, map = false }: { event: PublicEvent; map?: boolean }) {
  return (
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
          {eventWhere(event.place, event.village)}
          {map ? (
            <>
              {" "}
              <Link
                href={eventMapUrl(event.place, event.village)}
                external
                className="min-h-11 items-center"
              >
                Open in a map
              </Link>
            </>
          ) : null}
        </span>
      </li>
      <li className="flex items-start gap-2">
        <InfoIcon size={18} className="mt-0.5 shrink-0 text-ink-muted" />
        <span>{eventFacts(event)}</span>
      </li>
    </ul>
  );
}

/** Who runs it and who to ask. The organiser's contact is given by them to be public. */
export function EventContact({ event }: { event: PublicEvent }) {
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

/** An upcoming event in full: the list view's card. */
export function UpcomingEvent({ event }: { event: PublicEvent }) {
  const anchor = eventAnchor(event.slug);
  return (
    <article
      id={anchor}
      aria-labelledby={`${anchor}-title`}
      className="flex h-full scroll-mt-4 flex-col gap-3 rounded-md border-2 border-rule-soft bg-ground p-4 target:border-action"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Tag>{EVENT_TYPE_LABELS[event.type]}</Tag>
        {event.dateToConfirm ? <Tag>Date to be confirmed</Tag> : null}
        {event.isSample ? <SampleTag /> : null}
      </div>
      <h3 id={`${anchor}-title`} className="text-xl leading-snug font-bold text-balance">
        <Link href={eventPath(event.slug)} className="text-ink">
          {event.title}
        </Link>
      </h3>
      <EventFactsList event={event} />
      {event.description ? <p className="text-pretty">{event.description}</p> : null}
      <EventContact event={event} />
      <div className="mt-auto pt-1">
        <EventActions event={event} />
      </div>
    </article>
  );
}

/** A past event, in short, with its recap. */
export function PastEvent({ event }: { event: PublicEvent }) {
  return (
    <article id={eventAnchor(event.slug)} className="scroll-mt-4 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="text-lg leading-snug font-bold text-balance">
          <Link href={eventPath(event.slug)} className="text-ink">
            {event.title}
          </Link>{" "}
          {event.isSample ? <SampleTag className="ms-1" /> : null}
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

/**
 * One line in the month and year views: time (or the day), the title as a link, and where.
 * `when` is what goes in the left column.
 */
export function EventRow({
  event,
  when,
  ended,
  level = 4,
}: {
  event: PublicEvent;
  when: "time" | "day";
  ended: boolean;
  /** The heading level of the title: one below the section it sits in. */
  level?: 4 | 5;
}) {
  const Heading = level === 5 ? "h5" : "h4";
  const left = event.dateToConfirm
    ? "Date to be confirmed"
    : when === "time"
      ? formatTime(event.startsAt)
      : formatDate(event.startsAt).replace(/ \d{4}$/, "");
  return (
    <article
      id={eventAnchor(event.slug)}
      className="grid scroll-mt-4 gap-x-4 gap-y-1 py-3 sm:grid-cols-[9rem_minmax(0,1fr)]"
    >
      <p className="font-semibold tabular-nums">
        <time dateTime={event.startsAt.toISOString()}>{left}</time>
      </p>
      <div className="flex flex-col gap-1">
        <Heading className="leading-snug font-bold text-balance">
          <Link href={eventPath(event.slug)} className="text-ink">
            {event.title}
          </Link>
        </Heading>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-muted">
          <Tag>{EVENT_TYPE_LABELS[event.type]}</Tag>
          {ended ? <Tag>Happened</Tag> : null}
          {event.isSample ? <SampleTag /> : null}
          <span>
            {event.village
              ? eventWhere(event.place, event.village)
              : `${event.place} · all three villages`}
          </span>
        </p>
      </div>
    </article>
  );
}
