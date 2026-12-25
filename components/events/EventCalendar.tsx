import { connection } from "next/server";
import { SectionUnavailable } from "@/components/home/Section";
import { EmptyState, FilterChips, Link, Tabs, type FilterChip } from "@/components/ui";
import { CalendarIcon, ChevronRightIcon } from "@/components/ui/icons";
import { cx } from "@/lib/cx";
import { formatWeekdayDay } from "@/lib/dates";
import {
  CALENDAR_YEARS,
  describeEventFilters,
  dominicaDay,
  dominicaMonth,
  EVENT_TYPE_LABELS,
  EVENT_TYPES,
  EVENT_VIEW_LABELS,
  EVENT_VIEWS,
  eventsHref,
  groupByDay,
  groupByMonth,
  hasEventFilters,
  isStillAhead,
  matchesEventFilters,
  monthGrid,
  monthLabel,
  monthRange,
  parseEventFilters,
  shiftMonth,
  splitEvents,
  SUBMIT_EVENT_PATH,
  WEEKDAYS,
  yearRange,
  type EventFilters,
  type EventView,
} from "@/lib/events";
import { getEventsBetween, getEventsList, type PublicEvent } from "@/lib/events.server";
import { VILLAGE_LABELS, type Village } from "@/lib/places";
import { EventRow, PastEvent, UpcomingEvent } from "./EventCards";

const VILLAGES: readonly Village[] = ["colihaut", "dublanc", "bioche"];
const villageChip = (v: Village) =>
  v === "dublanc" ? "Dublanc (incl. Syndicate)" : VILLAGE_LABELS[v];

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * The events calendar (plan, section 7): the list (what's coming up, then past events with
 * their recaps), a month view and the year plan, filtered by village and type. Everything
 * is in the URL, so each view can be shared and works without JavaScript.
 */
export async function EventCalendar({ searchParams }: { searchParams: SearchParams }) {
  const filters = parseEventFilters(await searchParams);
  await connection();
  const now = new Date();
  // The month and year the views open on: this one, unless the URL says otherwise.
  const month = filters.month ?? dominicaMonth(now);
  const year = filters.year ?? Number(dominicaDay(now).slice(0, 4));

  let events: PublicEvent[];
  try {
    events = await loadEvents(filters.view, month, year);
  } catch (error) {
    console.error("Events: could not load the calendar", error);
    return <SectionUnavailable what="events" />;
  }
  events = events.filter((e) => matchesEventFilters(e, filters));

  return (
    <>
      <Tabs
        label="How to see the events"
        items={EVENT_VIEWS.map((view) => ({
          href: eventsHref({
            ...filters,
            view,
            month: view === "month" ? filters.month : undefined,
            year: view === "year" ? filters.year : undefined,
          }),
          label: EVENT_VIEW_LABELS[view],
          current: filters.view === view,
        }))}
      />
      <Filters filters={filters} />
      {hasEventFilters(filters) ? (
        <p role="status" className="mt-4 text-lg">
          Showing events {describeEventFilters(filters)}.{" "}
          <Link
            href={eventsHref({ view: filters.view, month: filters.month, year: filters.year })}
            className="min-h-11 items-center"
          >
            Show every event
          </Link>
        </p>
      ) : null}
      <div className="mt-8">
        {filters.view === "month" ? (
          <MonthView month={month} events={events} filters={filters} now={now} />
        ) : filters.view === "year" ? (
          <YearView year={year} events={events} filters={filters} now={now} />
        ) : (
          <ListView events={events} filters={filters} now={now} />
        )}
      </div>
    </>
  );
}

/** The events a view needs: a month, a year, or what's coming up plus the latest past ones. */
async function loadEvents(view: EventView, month: string, year: number): Promise<PublicEvent[]> {
  if (view === "list") return getEventsList();
  const { from, to } = view === "month" ? monthRange(month) : yearRange(year);
  return getEventsBetween(from.toISOString(), to.toISOString());
}

function Filters({ filters }: { filters: EventFilters }) {
  const villageChips: FilterChip[] = [
    {
      href: eventsHref({ ...filters, village: undefined }),
      label: "All",
      selected: !filters.village,
    },
    ...VILLAGES.map((v) => ({
      href: eventsHref({ ...filters, village: v }),
      label: villageChip(v),
      selected: filters.village === v,
    })),
  ];
  const typeChips: FilterChip[] = [
    { href: eventsHref({ ...filters, type: undefined }), label: "All", selected: !filters.type },
    ...EVENT_TYPES.map((t) => ({
      href: eventsHref({ ...filters, type: t }),
      label: EVENT_TYPE_LABELS[t],
      selected: filters.type === t,
    })),
  ];
  return (
    <details
      className="group mt-6 rounded-md border-2 border-rule-soft bg-ground-2"
      open={hasEventFilters(filters)}
    >
      <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-2 px-4 py-2 font-semibold">
        <span>
          <span className="text-action">Filter events</span>{" "}
          <span className="font-normal text-ink-muted">by village or kind</span>
        </span>
        <ChevronRightIcon className="shrink-0 text-action transition-transform duration-[var(--dur-base)] ease-out group-open:rotate-90" />
      </summary>
      <div className="space-y-5 px-4 pt-1 pb-4">
        <FilterChips label="Village" chips={villageChips} />
        <FilterChips label="Kind of event" chips={typeChips} />
      </div>
    </details>
  );
}

// ---------------------------------------------------------------------------
// List
// ---------------------------------------------------------------------------

function ListView({
  events,
  filters,
  now,
}: {
  events: PublicEvent[];
  filters: EventFilters;
  now: Date;
}) {
  const { upcoming, past } = splitEvents(events, now);
  const filtered = hasEventFilters(filters);
  return (
    <>
      <section aria-labelledby="upcoming-title">
        <h2 id="upcoming-title" className="mb-4 text-2xl font-bold">
          Coming up
        </h2>
        {upcoming.length === 0 ? (
          <EmptyState
            title={filtered ? "Nothing coming up that matches" : "No events planned just now"}
            icon={<CalendarIcon size={28} />}
          >
            New events show here as soon as they are confirmed. Clubs, churches and village councils
            can <Link href={SUBMIT_EVENT_PATH}>send theirs in</Link>.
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
        <p className="mt-1 mb-4 text-ink-muted">
          What happened, in short. Newest first. Older ones are on the{" "}
          <Link href={eventsHref({ ...filters, view: "year" })}>year plan</Link>.
        </p>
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

// ---------------------------------------------------------------------------
// Month
// ---------------------------------------------------------------------------

const dayAnchor = (day: string) => `day-${day}`;

function canOpenMonth(month: string): boolean {
  const y = Number(month.slice(0, 4));
  return y >= CALENDAR_YEARS.min && y <= CALENDAR_YEARS.max;
}

function MonthView({
  month,
  events,
  filters,
  now,
}: {
  month: string;
  events: PublicEvent[];
  filters: EventFilters;
  now: Date;
}) {
  const byDay = groupByDay(events);
  const today = dominicaDay(now);
  const prev = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);
  const thisMonth = dominicaMonth(now);
  const titleId = "month-title";

  return (
    <section aria-labelledby={titleId}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id={titleId} className="text-2xl font-bold">
          {monthLabel(month)}
        </h2>
        <nav aria-label="Other months" className="flex flex-wrap items-center gap-x-5">
          {canOpenMonth(prev) ? (
            <Link
              href={eventsHref({ ...filters, view: "month", month: prev })}
              className="min-h-11 items-center gap-1"
            >
              <ChevronRightIcon size={18} className="rotate-180" />
              {monthLabel(prev)}
            </Link>
          ) : null}
          {month !== thisMonth ? (
            <Link
              href={eventsHref({ ...filters, view: "month", month: undefined })}
              className="min-h-11 items-center"
            >
              This month
            </Link>
          ) : null}
          {canOpenMonth(next) ? (
            <Link
              href={eventsHref({ ...filters, view: "month", month: next })}
              className="min-h-11 items-center gap-1"
            >
              {monthLabel(next)}
              <ChevronRightIcon size={18} />
            </Link>
          ) : null}
        </nav>
      </div>

      {/* Full width on a phone, so each day stays a fair size to tap. */}
      <table className="-mx-4 mt-4 w-[calc(100%+2rem)] table-fixed border-collapse sm:mx-0 sm:w-full">
        <caption className="sr-only">
          {monthLabel(month)}. Days with events are links to that day&apos;s list below.
        </caption>
        <thead>
          <tr>
            {WEEKDAYS.map((d) => (
              <th key={d.short} scope="col" className="pb-1 text-sm font-semibold text-ink-muted">
                <abbr title={d.long} className="no-underline">
                  {d.short}
                </abbr>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {monthGrid(month).map((week, i) => (
            <tr key={i}>
              {week.map((day, j) => {
                if (!day) return <td key={j} className="border border-rule-soft bg-ground-2" />;
                const count = byDay.get(day)?.length ?? 0;
                const isToday = day === today;
                const number = Number(day.slice(8));
                const inner = (
                  <>
                    <span className={cx("tabular-nums", isToday && "font-bold")}>{number}</span>
                    {count ? (
                      <span aria-hidden="true" className="flex gap-0.5">
                        {Array.from({ length: Math.min(count, 3) }, (_, k) => (
                          <span key={k} className="size-1.5 rounded-full bg-action" />
                        ))}
                      </span>
                    ) : null}
                    {isToday ? <span className="sr-only"> (today)</span> : null}
                    {count ? (
                      <span className="sr-only">
                        : {count} {count === 1 ? "event" : "events"}
                      </span>
                    ) : null}
                  </>
                );
                return (
                  <td
                    key={day}
                    className={cx(
                      "h-12 border border-rule-soft p-0 text-center align-middle",
                      isToday && "outline-2 -outline-offset-2 outline-night",
                    )}
                  >
                    {count ? (
                      <a
                        href={`#${dayAnchor(day)}`}
                        className="flex h-full min-h-12 w-full flex-col items-center justify-center gap-1 font-semibold text-action hover:bg-ground-2"
                      >
                        {inner}
                      </a>
                    ) : (
                      <span className="flex h-full min-h-12 flex-col items-center justify-center gap-1 text-ink-muted">
                        {inner}
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <h3 className="mt-8 mb-2 text-xl font-bold">Day by day</h3>
      {byDay.size === 0 ? (
        <EmptyState title={`Nothing on the calendar for ${monthLabel(month)}`}>
          {hasEventFilters(filters)
            ? "Nothing matches these filters this month. Try another month, or show every event."
            : "Try another month, or see the year plan."}
        </EmptyState>
      ) : (
        <ol className="flex flex-col gap-6">
          {[...byDay.entries()].map(([day, dayEvents]) => (
            <li key={day} id={dayAnchor(day)} className="scroll-mt-4">
              <h4 className="border-b-2 border-rule-soft pb-1 text-lg font-bold">
                <time dateTime={day}>{formatWeekdayDay(day)}</time>
                {day === today ? (
                  <span className="font-normal text-ink-muted"> · today</span>
                ) : null}
              </h4>
              <ul className="divide-y-2 divide-rule-soft">
                {dayEvents.map((e) => (
                  <li key={e.slug}>
                    <EventRow event={e} when="time" ended={!isStillAhead(e, now)} level={5} />
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Year plan
// ---------------------------------------------------------------------------

function YearView({
  year,
  events,
  filters,
  now,
}: {
  year: number;
  events: PublicEvent[];
  filters: EventFilters;
  now: Date;
}) {
  const months = groupByMonth(events, year);
  const thisYear = Number(dominicaDay(now).slice(0, 4));
  const ahead = events.filter((e) => isStillAhead(e, now)).length;

  return (
    <section aria-labelledby="year-title">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id="year-title" className="text-2xl font-bold">
          The plan for {year}
        </h2>
        <nav aria-label="Other years" className="flex flex-wrap items-center gap-x-5">
          {year > CALENDAR_YEARS.min ? (
            <Link
              href={eventsHref({ ...filters, view: "year", year: year - 1 })}
              className="min-h-11 items-center gap-1"
            >
              <ChevronRightIcon size={18} className="rotate-180" />
              {year - 1}
            </Link>
          ) : null}
          {year !== thisYear ? (
            <Link
              href={eventsHref({ ...filters, view: "year", year: undefined })}
              className="min-h-11 items-center"
            >
              This year
            </Link>
          ) : null}
          {year < CALENDAR_YEARS.max ? (
            <Link
              href={eventsHref({ ...filters, view: "year", year: year + 1 })}
              className="min-h-11 items-center gap-1"
            >
              {year + 1}
              <ChevronRightIcon size={18} />
            </Link>
          ) : null}
        </nav>
      </div>
      <p className="mt-1 max-w-[65ch] text-ink-muted">
        Every event planned for the year, month by month, so you can see the plan.{" "}
        {events.length === 0
          ? null
          : `${events.length} ${events.length === 1 ? "event" : "events"}, ${ahead} still to come.`}{" "}
        Some dates are still to be confirmed.
      </p>

      <ol className="mt-6 grid gap-x-8 gap-y-8 lg:grid-cols-2">
        {months.map(({ month, events: monthEvents }) => (
          <li key={month}>
            <section aria-labelledby={`plan-${month}`}>
              <h3
                id={`plan-${month}`}
                className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-rule pb-1 text-xl font-bold"
              >
                {monthLabel(month).replace(/ \d{4}$/, "")}
                {monthEvents.length ? (
                  <Link
                    href={eventsHref({ ...filters, view: "month", month, year: undefined })}
                    className="min-h-11 items-center text-base font-semibold"
                  >
                    See the month
                    <span className="sr-only">: {monthLabel(month)}</span>
                  </Link>
                ) : null}
              </h3>
              {monthEvents.length ? (
                <ul className="divide-y-2 divide-rule-soft">
                  {monthEvents.map((e) => (
                    <li key={e.slug}>
                      <EventRow event={e} when="day" ended={!isStillAhead(e, now)} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-3 text-ink-muted">Nothing planned yet.</p>
              )}
            </section>
          </li>
        ))}
      </ol>
    </section>
  );
}
