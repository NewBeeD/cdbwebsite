import { connection } from "next/server";
import { SectionUnavailable } from "@/components/home/Section";
import { EmptyState, FilterChips, Link, SampleTag, ShareOnWhatsApp } from "@/components/ui";
import type { FilterChip } from "@/components/ui";
import { ChevronRightIcon } from "@/components/ui/icons";
import { getPlan } from "@/content/manifesto";
import { PLAN_SLUGS } from "@/lib/manifesto";
import { VILLAGE_LABELS, type Village } from "@/lib/places";
import {
  countPromisesBy,
  hasPromiseFilters,
  matchesPromiseFilters,
  parsePromiseFilters,
  PROMISE_STATUS_LABELS,
  PROMISE_STATUSES,
  promisesHref,
  sortPromises,
  withPromiseFilter,
  type PromiseFilterKey,
  type PromiseFilters,
} from "@/lib/promises";
import { getPublicPromises, type PublicPromise } from "@/lib/promises.server";
import { absoluteUrl, SITE } from "@/lib/site";
import { PromiseList } from "./PromiseList";

const VILLAGES: readonly Village[] = ["colihaut", "dublanc", "bioche"];
const villageChip = (v: Village) =>
  v === "dublanc" ? "Dublanc (incl. Syndicate)" : VILLAGE_LABELS[v];

/** The tally, the filters and the promises. Streams in after the page's header. */
export async function PromiseTracker({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filters = parsePromiseFilters(await searchParams);
  await connection();
  let promises: PublicPromise[];
  try {
    promises = await getPublicPromises();
  } catch (error) {
    console.error("Promises: could not load the tracker", error);
    return <SectionUnavailable what="promises" />;
  }
  if (promises.length === 0) {
    return (
      <EmptyState title="No promises written down yet">
        Every promise from the manifesto shows here, with what has happened since.
      </EmptyState>
    );
  }

  const shown = sortPromises(promises.filter((p) => matchesPromiseFilters(p, filters)));
  const filtered = hasPromiseFilters(filters);
  const description = describe(filters);

  return (
    <>
      <Tally promises={promises} />
      <Filters promises={promises} filters={filters} open={filtered} />

      <div className="mt-6 mb-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p role="status" className="text-lg">
          {filtered ? (
            <>
              Showing <strong>{shown.length}</strong> of {promises.length} promises: {description}.{" "}
              <Link href={promisesHref({})} className="min-h-11 items-center">
                Show all
              </Link>
            </>
          ) : (
            <>
              <strong>{promises.length}</strong> promises, work under way first.
            </>
          )}
        </p>
        {filtered && shown.length > 0 ? (
          <ShareOnWhatsApp
            url={absoluteUrl(promisesHref(filters))}
            text={`Promises (${description}): ${SITE.name}`}
            variant="secondary"
            size="sm"
          />
        ) : null}
      </div>

      {shown.some((p) => p.isSample) ? (
        <p className="mb-4 flex items-center gap-2 text-sm">
          <SampleTag /> Promises marked SAMPLE are test data, not real promises.
        </p>
      ) : null}

      {shown.length === 0 ? (
        <EmptyState
          title="No promises match these filters"
          action={<Link href={promisesHref({})}>Show every promise</Link>}
        >
          Nothing is {description}. Try fewer filters.
        </EmptyState>
      ) : (
        <PromiseList promises={shown} showPlace headingLevel={2} />
      )}
    </>
  );
}

/** "21 promises: 2 Done, 3 Working on it, …", always the whole list, not the filtered one. */
function Tally({ promises }: { promises: readonly PublicPromise[] }) {
  const counts = PROMISE_STATUSES.map((s) => ({
    status: s,
    n: promises.filter((p) => p.status === s).length,
  })).filter((c) => c.n > 0);
  return (
    <dl className="mb-6 flex flex-wrap gap-x-6 gap-y-2" aria-label="Every promise, by status">
      {counts.map((c) => (
        <div key={c.status} className="flex items-baseline gap-2">
          <dt className="text-ink-muted">{PROMISE_STATUS_LABELS[c.status]}</dt>
          <dd className="display text-2xl tabular-nums">{c.n}</dd>
        </div>
      ))}
    </dl>
  );
}

function describe(f: PromiseFilters): string {
  const parts: string[] = [];
  if (f.village) {
    parts.push(
      f.village === "dublanc"
        ? "in Dublanc (including Syndicate)"
        : `in ${VILLAGE_LABELS[f.village]}`,
    );
  }
  if (f.plan) parts.push(`under “${getPlan(f.plan).title}”`);
  if (f.status) parts.push(`marked ${PROMISE_STATUS_LABELS[f.status]}`);
  return parts.join(", ");
}

function Filters({
  promises,
  filters,
  open,
}: {
  promises: readonly PublicPromise[];
  filters: PromiseFilters;
  open: boolean;
}) {
  const chips = <K extends PromiseFilterKey>(
    key: K,
    options: readonly NonNullable<PromiseFilters[K]>[],
    label: (o: NonNullable<PromiseFilters[K]>) => string,
    hideEmpty: boolean,
  ): FilterChip[] => {
    const counts = countPromisesBy(promises, filters, key, options);
    return [
      {
        href: promisesHref(withPromiseFilter(filters, key, undefined)),
        label: "All",
        selected: filters[key] === undefined,
      },
      ...options
        .filter((o) => !hideEmpty || (counts.get(o) ?? 0) > 0 || filters[key] === o)
        .map((o) => ({
          href: promisesHref(withPromiseFilter(filters, key, o)),
          label: label(o),
          count: counts.get(o) ?? 0,
          selected: filters[key] === o,
        })),
    ];
  };

  return (
    <details className="group rounded-md border-2 border-rule-soft bg-ground-2" open={open}>
      <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-2 px-4 py-2 font-semibold">
        <span>
          <span className="text-action">Filter promises</span>{" "}
          <span className="font-normal text-ink-muted">by village, status or plan</span>
        </span>
        <ChevronRightIcon className="shrink-0 text-action transition-transform duration-[var(--dur-base)] ease-out group-open:rotate-90" />
      </summary>
      <div className="space-y-5 px-4 pt-1 pb-4">
        <FilterChips label="Village" chips={chips("village", VILLAGES, villageChip, false)} />
        <FilterChips
          label="Status"
          chips={chips("status", PROMISE_STATUSES, (s) => PROMISE_STATUS_LABELS[s], true)}
        />
        <FilterChips
          label="Plan"
          chips={chips("plan", PLAN_SLUGS, (s) => getPlan(s).title, true)}
        />
      </div>
    </details>
  );
}
