import NextLink from "@/components/ui/NextLink";
import { connection } from "next/server";
import { Confirm, Todo } from "@/components/content/Marks";
import { RichText } from "@/components/content/RichText";
import { UpdatePhotos } from "@/components/content/UpdatePhotos";
import { SectionUnavailable } from "@/components/home/Section";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { EmptyState, Link, SampleTag, Tag } from "@/components/ui";
import { CalendarIcon, ClockIcon, PinIcon } from "@/components/ui/icons";
import { getPlan } from "@/content/manifesto";
import { formatDate } from "@/lib/dates";
import { REPORT_PATH } from "@/lib/get-involved";
import { issuesHref } from "@/lib/issues";
import { getPublicIssues } from "@/lib/issues.server";
import { IssueList } from "@/components/issues/IssueList";
import {
  EVENT_TYPE_LABELS,
  eventPath,
  eventsHref,
  eventWhenText,
  eventWhere,
  splitEvents,
} from "@/lib/events";
import { isPlanSlug } from "@/lib/manifesto";
import { newsHref, newsPostPath } from "@/lib/news";
import { photoSources } from "@/lib/photo-src";
import type { Village } from "@/lib/places";
import { trackerHref } from "@/lib/projects";
import { groupForVillage, PROMISE_GAPS, promisesHref } from "@/lib/promises";
import { getPublicPromises } from "@/lib/promises.server";
import { PromiseList } from "@/components/promises/PromiseList";
import {
  GROUP_KIND_LABELS,
  VILLAGE_PAGE_NAMES,
  type LocalGroup,
  type VillageNeed,
} from "@/lib/villages";
import {
  getVillageEvents,
  getVillagePhotos,
  getVillageProjects,
  getVillageUpdates,
} from "@/lib/villages.server";

// The sections of a village page (plan, section 9). The ones from the database stream in,
// each on its own (promises too, now that they carry a status); the written ones (needs,
// groups) are in the static shell.

const planTitle = (slug: string | null) => (slug && isPlanSlug(slug) ? getPlan(slug).title : null);

/** The newest public photos from the village's projects. Nothing at all when there are none. */
export async function VillagePhotos({ village }: { village: Village }) {
  await connection();
  let photos;
  try {
    photos = await getVillagePhotos(village);
  } catch (error) {
    console.error(`Village ${village}: could not load photos`, error);
    return null;
  }
  if (photos.length === 0) return null;
  return (
    <ul className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label="Photos from the work">
      {photos.map((p) => (
        <li key={p.id}>
          <figure className="flex flex-col gap-1">
            <a href={`/files/${p.id}`} className="block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                {...photoSources(p.id)}
                sizes="(min-width: 640px) 33vw, 50vw"
                alt={p.caption ?? (p.project ? `Photo from ${p.project.name}` : "Project photo")}
                loading="lazy"
                decoding="async"
                className="aspect-[4/3] w-full rounded-sm bg-track object-cover"
              />
            </a>
            {p.caption || p.project ? (
              <figcaption className="text-sm text-ink-muted">
                {p.caption}
                {p.caption && p.project ? " · " : null}
                {p.project ? (
                  <NextLink
                    href={`/projects/${p.project.slug}`}
                    className="inline-flex min-h-11 items-center text-action underline underline-offset-[0.2em]"
                  >
                    {p.project.name}
                  </NextLink>
                ) : null}
              </figcaption>
            ) : null}
          </figure>
        </li>
      ))}
    </ul>
  );
}

/** Only this village's projects, as cards, live work first. */
export async function VillageProjects({ village }: { village: Village }) {
  await connection();
  let projects;
  try {
    projects = await getVillageProjects(village);
  } catch (error) {
    console.error(`Village ${village}: could not load projects`, error);
    return <SectionUnavailable what="projects" />;
  }
  if (projects.length === 0) {
    return (
      <EmptyState title={`No projects in ${VILLAGE_PAGE_NAMES[village]} yet`}>
        When work starts here, it shows on this page with its milestones and money.
      </EmptyState>
    );
  }
  return (
    <>
      {projects.some((p) => p.isSample) ? (
        <p className="mb-4 flex items-center gap-2 text-sm">
          <SampleTag /> Projects marked SAMPLE are test data, not real projects.
        </p>
      ) : null}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((p) => (
          <ProjectCard
            key={p.slug}
            project={p}
            money={p.money}
            planTitle={planTitle(p.planSlug) ?? undefined}
          />
        ))}
      </ul>
      <p className="mt-4">
        <Link href={trackerHref({ village })} className="min-h-11 items-center">
          Filter these in the project tracker
        </Link>
      </p>
    </>
  );
}

/**
 * The manifesto's promises for this village, in its own words and order, each with its
 * status today (promise tracker). Syndicate's are its own group on Dublanc's page.
 */
export async function VillagePromiseList({ village }: { village: Village }) {
  await connection();
  let promises;
  try {
    promises = await getPublicPromises();
  } catch (error) {
    console.error(`Village ${village}: could not load promises`, error);
    return <SectionUnavailable what="promises" />;
  }
  const groups = groupForVillage(promises, village);
  if (groups.length === 0) {
    return (
      <EmptyState title="No promises written down here yet">
        The manifesto&rsquo;s promises for {VILLAGE_PAGE_NAMES[village]} show here, with what has
        happened since.
      </EmptyState>
    );
  }
  return (
    <>
      {groups.map((g) => (
        <div key={g.key} className="mt-4 first:mt-0">
          {groups.length > 1 ? <h3 className="mb-2 text-lg font-bold">{g.heading}:</h3> : null}
          <PromiseList promises={g.promises} syndicate={g.syndicate} />
        </div>
      ))}
      <p className="mt-4 max-w-[65ch] text-pretty text-ink-muted">
        Progress on each promise shows in the projects above.{" "}
        <Link href={promisesHref({ village })}>
          Every promise for {VILLAGE_PAGE_NAMES[village]}, in the promise tracker
        </Link>
      </p>
    </>
  );
}

/** Approved events in this village: what's coming, then the most recent past ones. */
export async function VillageEvents({ village }: { village: Village }) {
  await connection();
  let events;
  try {
    events = await getVillageEvents(village);
  } catch (error) {
    console.error(`Village ${village}: could not load events`, error);
    return <SectionUnavailable what="events" />;
  }
  const { upcoming, past } = splitEvents(events, new Date());
  const recent = past.slice(0, 3);
  if (upcoming.length === 0 && recent.length === 0) {
    return (
      <EmptyState title="No events here yet" icon={<CalendarIcon size={28} />}>
        Events in {VILLAGE_PAGE_NAMES[village]} show here once they are confirmed.{" "}
        <Link href="/events">See every event</Link>
      </EmptyState>
    );
  }
  return (
    <>
      {upcoming.length > 0 ? (
        <ol className="divide-y-2 divide-rule-soft border-y-2 border-rule-soft">
          {upcoming.map((e) => (
            <li key={e.slug} className="flex flex-col gap-1 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <Tag>{EVENT_TYPE_LABELS[e.type]}</Tag>
                {e.isSample ? <SampleTag /> : null}
              </div>
              <h3 className="text-lg leading-snug font-bold text-balance">
                <NextLink
                  href={eventPath(e.slug)}
                  className="text-action underline underline-offset-[0.2em] hover:text-action-hover"
                >
                  {e.title}
                </NextLink>
              </h3>
              <p className="flex items-start gap-2">
                <ClockIcon size={18} className="mt-0.5 shrink-0 text-ink-muted" />
                <span className="sr-only">When: </span>
                <time dateTime={e.startsAt.toISOString()} className="font-semibold">
                  {eventWhenText(e)}
                </time>
              </p>
              <p className="flex items-start gap-2">
                <PinIcon size={18} className="mt-0.5 shrink-0 text-ink-muted" />
                <span>
                  <span className="sr-only">Where: </span>
                  {eventWhere(e.place, e.village)}
                </span>
              </p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-ink-muted">Nothing planned here just now.</p>
      )}
      {recent.length > 0 ? (
        <>
          <h3 className="mt-6 text-lg font-bold">Recently</h3>
          <ul className="mt-2 space-y-2">
            {recent.map((e) => (
              <li key={e.slug}>
                <Link href={eventPath(e.slug)} className="font-semibold">
                  {e.title}
                </Link>{" "}
                {e.isSample ? <SampleTag className="ms-1" /> : null}
                <span className="text-ink-muted">
                  {" · "}
                  <time dateTime={e.startsAt.toISOString()}>{formatDate(e.startsAt)}</time>
                </span>
                {e.recap ? <p className="max-w-[65ch] text-pretty">{e.recap}</p> : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <p className="mt-4">
        <Link href={eventsHref({ view: "list", village })} className="min-h-11 items-center">
          Every event for {VILLAGE_PAGE_NAMES[village]}, with add-to-calendar
        </Link>
      </p>
    </>
  );
}

/** Published posts tagged with this village or about one of its projects. */
export async function VillageNews({ village }: { village: Village }) {
  await connection();
  let updates;
  try {
    updates = await getVillageUpdates(village);
  } catch (error) {
    console.error(`Village ${village}: could not load updates`, error);
    return <SectionUnavailable what="updates" />;
  }
  if (updates.length === 0) {
    return (
      <EmptyState title="No news from here yet">
        Short updates on the work in {VILLAGE_PAGE_NAMES[village]} will show here.
      </EmptyState>
    );
  }
  return (
    <>
      <ol className="space-y-4">
        {updates.map((u) => (
          <li key={u.slug}>
            <article className="flex flex-col gap-2 rounded-md border-2 border-rule-soft bg-ground p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="text-lg leading-snug font-bold text-balance">
                  <Link href={newsPostPath(u.slug)} className="text-ink">
                    {u.title}
                  </Link>
                </h3>
                {u.isSample ? <SampleTag /> : null}
              </div>
              <p className="text-sm text-ink-muted">
                Posted{" "}
                <time dateTime={u.publishedAt.toISOString()}>{formatDate(u.publishedAt)}</time>
              </p>
              <RichText text={u.body} />
              <UpdatePhotos photos={u.photos} />
              {u.hasVideo ? (
                <p>
                  <Link href={newsPostPath(u.slug)} className="min-h-11 items-center">
                    Watch the video with this update
                  </Link>
                </p>
              ) : null}
              {u.project ? (
                <p className="pt-1">
                  <Link href={`/projects/${u.project.slug}`} className="min-h-11 items-center">
                    About this project: {u.project.name}
                  </Link>
                </p>
              ) : null}
            </article>
          </li>
        ))}
      </ol>
      <p className="mt-4">
        <Link href={newsHref({ village })} className="min-h-11 items-center">
          All news from {VILLAGE_PAGE_NAMES[village]}
        </Link>
      </p>
    </>
  );
}

/** What people here have asked for, in their own words, with where it was said. */
export function VillageNeeds({
  village,
  needs,
}: {
  village: Village;
  needs: readonly VillageNeed[];
}) {
  const toConfirm = PROMISE_GAPS[village];
  return (
    <>
      {needs.length > 0 ? (
        <ul className="space-y-4">
          {needs.map((n) => (
            <li key={n.said}>
              <blockquote className="border-hull max-w-[60ch] border-l-4 pl-4">
                <p className="text-lg font-semibold text-pretty">
                  {n.confirm ? (
                    <Confirm>&ldquo;{n.said}&rdquo;</Confirm>
                  ) : (
                    <>&ldquo;{n.said}&rdquo;</>
                  )}
                </p>
                <footer className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-muted">
                  {n.syndicate ? <Tag>Syndicate</Tag> : null}
                  <cite className="not-italic">{n.source}</cite>
                </footer>
              </blockquote>
            </li>
          ))}
        </ul>
      ) : null}
      <Todo>{toConfirm ?? "Other needs people have raised here."}</Todo>
    </>
  );
}

/** How many reported problems a village page shows before linking to the full list. */
export const VILLAGE_ISSUES_SHOWN = 5;

/**
 * Problems reported here, once staff have read them (still open first). Never who reported
 * them. Always ends with "Report a problem", so the section is useful even when empty.
 */
export async function VillageIssues({ village }: { village: Village }) {
  await connection();
  let issues;
  try {
    issues = (await getPublicIssues()).filter((i) => i.village === village);
  } catch (error) {
    console.error(`Village ${village}: could not load reported problems`, error);
    return <SectionUnavailable what="problems reported" />;
  }
  const report = (
    <p className="mt-4 max-w-[65ch] text-pretty">
      Something that needs fixing in {VILLAGE_PAGE_NAMES[village]}?{" "}
      <Link href={REPORT_PATH} prefetch={false}>
        Report a problem
      </Link>
      .
    </p>
  );
  if (issues.length === 0) {
    return (
      <>
        <p className="max-w-[65ch] text-pretty text-ink-muted">
          No problems on the list for {VILLAGE_PAGE_NAMES[village]} yet. Reports show here once we
          have read them.
        </p>
        {report}
      </>
    );
  }
  return (
    <>
      <IssueList
        issues={issues.slice(0, VILLAGE_ISSUES_SHOWN)}
        headingLevel={3}
        showVillage={false}
      />
      {issues.length > VILLAGE_ISSUES_SHOWN ? (
        <p className="mt-4">
          <Link href={issuesHref({ village })} prefetch={false}>
            All {issues.length} problems reported in {VILLAGE_PAGE_NAMES[village]}
          </Link>
        </p>
      ) : (
        <p className="mt-4">
          <Link href={issuesHref({ village })} prefetch={false}>
            The list of problems reported in {VILLAGE_PAGE_NAMES[village]}
          </Link>
        </p>
      )}
      {report}
    </>
  );
}

/** Village council, cooperatives, clubs, churches: organisations, always named. */
export function VillageGroups({ groups }: { groups: readonly LocalGroup[] }) {
  return (
    <>
      {groups.length > 0 ? (
        <ul className="divide-y-2 divide-rule-soft border-y-2 border-rule-soft">
          {groups.map((g) => (
            <li key={g.name} className="flex flex-col gap-1 py-3">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold">
                {g.name} <Tag>{GROUP_KIND_LABELS[g.kind]}</Tag>
              </p>
              {g.about ? <p className="max-w-[60ch] text-pretty">{g.about}</p> : null}
            </li>
          ))}
        </ul>
      ) : null}
      <Todo>
        The village council, cooperatives, clubs and churches here, each with a line on what they
        do.
      </Todo>
      <p className="mt-2 max-w-[65ch] text-pretty">
        Run a group here and want it listed?{" "}
        <Link href="/contact" prefetch={false}>
          Send us its name
        </Link>
        .
      </p>
    </>
  );
}

/** Local businesses: the directory (Build Prompt 7.6) fills this in. */
export function VillageBusinesses({ village }: { village: Village }) {
  return (
    <EmptyState title="The business directory is coming">
      Shops, fishers, farmers and makers in {VILLAGE_PAGE_NAMES[village]} will be listed here, each
      with their own permission. Run a business here?{" "}
      <Link href="/contact" prefetch={false}>
        Tell us about it
      </Link>
      .
    </EmptyState>
  );
}
