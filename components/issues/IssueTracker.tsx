import { connection } from "next/server";
import { SectionUnavailable } from "@/components/home/Section";
import { EmptyState, FilterChips, Link, SampleTag, ShareOnWhatsApp } from "@/components/ui";
import type { FilterChip } from "@/components/ui";
import { ChevronRightIcon } from "@/components/ui/icons";
import { REPORT_PATH } from "@/lib/get-involved";
import {
  countIssuesByStatus,
  ISSUE_STATUS_LABELS,
  ISSUE_STATUSES,
  issuesHref,
  matchesIssueFilters,
  parseIssueFilters,
  withIssueFilter,
  type IssueFilters,
} from "@/lib/issues";
import { getPublicIssues, type PublicIssue } from "@/lib/issues.server";
import { VILLAGE_LABELS, type Village } from "@/lib/places";
import { absoluteUrl, SITE } from "@/lib/site";
import { IssueList } from "./IssueList";

const VILLAGES: readonly Village[] = ["colihaut", "dublanc", "bioche"];
const villageChip = (v: Village) =>
  v === "dublanc" ? "Dublanc (incl. Syndicate)" : VILLAGE_LABELS[v];

/** The tally, the filters and the published reports. Streams in after the page's header. */
export async function IssueTracker({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filters = parseIssueFilters(await searchParams);
  await connection();
  let issues: PublicIssue[];
  try {
    issues = await getPublicIssues();
  } catch (error) {
    console.error("Issues: could not load the list", error);
    return <SectionUnavailable what="issues" />;
  }
  if (issues.length === 0) {
    return (
      <EmptyState
        title="No problems on the list yet"
        action={<Link href={REPORT_PATH}>Report a problem</Link>}
      >
        Reported problems show here once we have read them, with what is being done.
      </EmptyState>
    );
  }

  const shown = issues.filter((i) => matchesIssueFilters(i, filters));
  const filtered = Boolean(filters.village || filters.status);
  const description = describe(filters);
  const counts = countIssuesByStatus(issues);

  return (
    <>
      <dl className="mb-6 flex flex-wrap gap-x-6 gap-y-2" aria-label="Every problem, by status">
        {ISSUE_STATUSES.filter((s) => counts[s] > 0).map((s) => (
          <div key={s} className="flex items-baseline gap-2">
            <dt className="text-ink-muted">{ISSUE_STATUS_LABELS[s]}</dt>
            <dd className="display text-2xl tabular-nums">{counts[s]}</dd>
          </div>
        ))}
      </dl>
      <Filters issues={issues} filters={filters} open={filtered} />

      <div className="mt-6 mb-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p role="status" className="text-lg">
          {filtered ? (
            <>
              Showing <strong>{shown.length}</strong> of {issues.length} problems: {description}.{" "}
              <Link href={issuesHref({})} className="min-h-11 items-center">
                Show all
              </Link>
            </>
          ) : (
            <>
              <strong>{issues.length}</strong> problems, the ones still open first.
            </>
          )}
        </p>
        {filtered && shown.length > 0 ? (
          <ShareOnWhatsApp
            url={absoluteUrl(issuesHref(filters))}
            text={`Problems reported (${description}): ${SITE.name}`}
            variant="secondary"
            size="sm"
          />
        ) : null}
      </div>

      {shown.some((i) => i.isSample) ? (
        <p className="mb-4 flex items-center gap-2 text-sm">
          <SampleTag /> Reports marked SAMPLE are test data, not real problems.
        </p>
      ) : null}

      {shown.length === 0 ? (
        <EmptyState
          title="No problems match these filters"
          action={<Link href={issuesHref({})}>Show every problem</Link>}
        >
          Nothing is {description}. Try fewer filters.
        </EmptyState>
      ) : (
        <IssueList issues={shown} />
      )}
    </>
  );
}

function describe(f: IssueFilters): string {
  const parts: string[] = [];
  if (f.village) {
    parts.push(
      f.village === "dublanc"
        ? "in Dublanc (including Syndicate)"
        : `in ${VILLAGE_LABELS[f.village]}`,
    );
  }
  if (f.status) parts.push(`marked ${ISSUE_STATUS_LABELS[f.status]}`);
  return parts.join(", ");
}

function Filters({
  issues,
  filters,
  open,
}: {
  issues: readonly PublicIssue[];
  filters: IssueFilters;
  open: boolean;
}) {
  const count = (f: IssueFilters) => issues.filter((i) => matchesIssueFilters(i, f)).length;
  const villageChips: FilterChip[] = [
    {
      href: issuesHref(withIssueFilter(filters, "village", undefined)),
      label: "All",
      selected: !filters.village,
    },
    ...VILLAGES.map((v) => ({
      href: issuesHref(withIssueFilter(filters, "village", v)),
      label: villageChip(v),
      count: count(withIssueFilter(filters, "village", v)),
      selected: filters.village === v,
    })),
  ];
  const statusChips: FilterChip[] = [
    {
      href: issuesHref(withIssueFilter(filters, "status", undefined)),
      label: "All",
      selected: !filters.status,
    },
    ...ISSUE_STATUSES.map((s) => ({
      s,
      n: count(withIssueFilter(filters, "status", s)),
    }))
      .filter(({ s, n }) => n > 0 || filters.status === s)
      .map(({ s, n }) => ({
        href: issuesHref(withIssueFilter(filters, "status", s)),
        label: ISSUE_STATUS_LABELS[s],
        count: n,
        selected: filters.status === s,
      })),
  ];
  return (
    <details className="group rounded-md border-2 border-rule-soft bg-ground-2" open={open}>
      <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-2 px-4 py-2 font-semibold">
        <span>
          <span className="text-action">Filter problems</span>{" "}
          <span className="font-normal text-ink-muted">by village or status</span>
        </span>
        <ChevronRightIcon className="shrink-0 text-action transition-transform duration-[var(--dur-base)] ease-out group-open:rotate-90" />
      </summary>
      <div className="space-y-5 px-4 pt-1 pb-4">
        <FilterChips label="Village" chips={villageChips} />
        <FilterChips label="Status" chips={statusChips} />
      </div>
    </details>
  );
}
