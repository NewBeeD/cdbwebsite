import { connection } from "next/server";
import { SectionUnavailable } from "@/components/home/Section";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { EmptyState, FilterChips, Link, SampleTag, ShareOnWhatsApp } from "@/components/ui";
import type { FilterChip } from "@/components/ui";
import { ChevronRightIcon } from "@/components/ui/icons";
import { getPlan } from "@/content/manifesto";
import { STATUS_LABELS } from "@/lib/design/status";
import { PLAN_SLUGS, type PlanSlug } from "@/lib/manifesto";
import { toDesignStatus, VILLAGE_LABELS, type DbProjectStatus } from "@/lib/places";
import {
  countBy,
  filterProjects,
  hasFilters,
  parseProjectFilters,
  STATUS_ORDER,
  trackerHref,
  VILLAGES,
  withFilter,
  type FilterKey,
  type ProjectFilters,
} from "@/lib/projects";
import { getTrackerProjects, type TrackerProject } from "@/lib/projects.server";
import { absoluteUrl, FUND_HREF, SITE } from "@/lib/site";

const statusLabel = (s: DbProjectStatus) => STATUS_LABELS[toDesignStatus(s)];
const planTitle = (slug: string | null) =>
  slug && (PLAN_SLUGS as readonly string[]).includes(slug) ? getPlan(slug as PlanSlug).title : null;

/** The filters, the count of what's shown, and the cards. Streams in after the header. */
export async function Tracker({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filters = parseProjectFilters(await searchParams);
  await connection();
  let projects: TrackerProject[];
  try {
    projects = await getTrackerProjects();
  } catch (error) {
    console.error("Projects: could not load the tracker", error);
    return <SectionUnavailable what="projects" />;
  }

  if (projects.length === 0) {
    return (
      <EmptyState title="No projects yet">
        When the first project is written down, it shows here with its milestones and money.
      </EmptyState>
    );
  }

  const shown = filterProjects(projects, filters);
  const filtered = hasFilters(filters);
  const description = describeFilters(filters);
  const fundShown = shown.filter((p) => p.bucket === "fund");

  return (
    <>
      <Filters projects={projects} filters={filters} open={filtered} />

      <div className="mt-6 mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p role="status" className="text-lg">
          {filtered ? (
            <>
              Showing <strong>{shown.length}</strong> of {projects.length}{" "}
              {projects.length === 1 ? "project" : "projects"}: {description}.{" "}
              <Link href={trackerHref({})} className="min-h-11 items-center">
                Show all
              </Link>
            </>
          ) : (
            <>
              <strong>{projects.length}</strong> {projects.length === 1 ? "project" : "projects"},
              live work first.
            </>
          )}
        </p>
        {filtered && shown.length > 0 ? (
          <ShareOnWhatsApp
            url={absoluteUrl(trackerHref(filters))}
            text={`Projects (${description}): ${SITE.name}`}
            variant="secondary"
            size="sm"
          />
        ) : null}
      </div>

      {shown.some((p) => p.isSample) ? (
        <p className="mb-4 flex items-center gap-2 text-sm">
          <SampleTag /> Projects marked SAMPLE are test data, not real projects.
        </p>
      ) : null}

      {shown.length === 0 ? (
        <EmptyState
          title="No projects match these filters"
          action={<Link href={trackerHref({})}>Show every project</Link>}
        >
          Nothing is {description} yet. Try fewer filters.
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((p) => (
            <ProjectCard
              key={p.slug}
              project={p}
              money={p.money}
              planTitle={planTitle(p.planSlug) ?? undefined}
              headingLevel={2}
            />
          ))}
        </ul>
      )}

      {fundShown.length > 0 ? (
        <p className="mt-4 max-w-[65ch] text-pretty text-ink-muted">
          {fundShown.map((p) => `“${p.name}”`).join(", ")}{" "}
          {fundShown.length === 1 ? "keeps its" : "keep their"} money in the {SITE.fundName}
          &rsquo;s own books, separate from the campaign&rsquo;s.{" "}
          <Link href={FUND_HREF} prefetch={false}>
            About the Fund
          </Link>
        </p>
      ) : null}
    </>
  );
}

/** "in Bioche, under Youth and sport, In progress" */
function describeFilters(f: ProjectFilters): string {
  const parts: string[] = [];
  if (f.village) {
    parts.push(
      f.village === "dublanc"
        ? "in Dublanc (including Syndicate)"
        : `in ${VILLAGE_LABELS[f.village]}`,
    );
  }
  if (f.plan) parts.push(`under “${getPlan(f.plan).title}”`);
  if (f.status) parts.push(`marked ${statusLabel(f.status)}`);
  return parts.join(", ");
}

/**
 * Folded until a filter is chosen, so on a phone the projects come first; once one is
 * chosen it stays open, to change or clear it.
 */
function Filters({
  projects,
  filters,
  open,
}: {
  projects: TrackerProject[];
  filters: ProjectFilters;
  open: boolean;
}) {
  const chips = <K extends FilterKey>(
    key: K,
    options: readonly NonNullable<ProjectFilters[K]>[],
    label: (o: NonNullable<ProjectFilters[K]>) => string,
    hideEmpty: boolean,
  ): FilterChip[] => {
    const counts = countBy(projects, filters, key, options);
    return [
      {
        href: trackerHref(withFilter(filters, key, undefined)),
        label: "All",
        selected: filters[key] === undefined,
      },
      ...options
        .filter((o) => !hideEmpty || (counts.get(o) ?? 0) > 0 || filters[key] === o)
        .map((o) => ({
          href: trackerHref(withFilter(filters, key, o)),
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
          <span className="text-action">Filter projects</span>{" "}
          <span className="font-normal text-ink-muted">by village, plan or status</span>
        </span>
        <ChevronRightIcon className="shrink-0 text-action transition-transform duration-[var(--dur-base)] ease-out group-open:rotate-90" />
      </summary>
      <div className="space-y-5 px-4 pt-1 pb-4">
        <FilterChips
          label="Village"
          chips={chips(
            "village",
            VILLAGES,
            (v) => (v === "dublanc" ? "Dublanc (incl. Syndicate)" : VILLAGE_LABELS[v]),
            false,
          )}
        />
        <FilterChips label="Status" chips={chips("status", STATUS_ORDER, statusLabel, true)} />
        <FilterChips
          label="Plan"
          chips={chips("plan", PLAN_SLUGS, (s) => getPlan(s).title, true)}
        />
      </div>
    </details>
  );
}
