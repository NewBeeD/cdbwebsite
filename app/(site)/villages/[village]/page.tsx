import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { DraftNotice } from "@/components/content/DraftNotice";
import { SampleNotice } from "@/components/content/SampleNotice";
import { HomeSection, SectionLoading } from "@/components/home/Section";
import { Kweyol, PageFoot, PageHeader } from "@/components/site";
import NextLink from "@/components/ui/NextLink";
import {
  VillageBusinesses,
  VillageEvents,
  VillageGroups,
  VillageIssues,
  VillageNeeds,
  VillageNews,
  VillagePhotos,
  VillageProjects,
  VillagePromiseList,
} from "@/components/villages/VillageSections";
import { getVillageContent } from "@/content/villages";
import { toDate } from "@/lib/dates";
import { KWEYOL } from "@/lib/kweyol";
import { newestDate } from "@/lib/last-updated";
import { pageMetadata } from "@/lib/metadata";
import type { Village } from "@/lib/places";
import { SITE } from "@/lib/site";
import {
  isVillage,
  VILLAGE_PAGE_NAMES,
  VILLAGE_TAGLINES,
  VILLAGES,
  VILLAGES_HREF,
  villagePath,
} from "@/lib/villages";
import { getVillageLatestChange } from "@/lib/villages.server";

export function generateStaticParams() {
  return VILLAGES.map((village) => ({ village }));
}

export async function generateMetadata({
  params,
}: PageProps<"/villages/[village]">): Promise<Metadata> {
  const { village } = await params;
  if (!isVillage(village)) return {};
  return pageMetadata({
    title: VILLAGE_PAGE_NAMES[village],
    description: getVillageContent(village).description,
    path: villagePath(village),
  });
}

const SECTIONS = [
  { id: "projects", label: "Projects" },
  { id: "promises", label: "Promises" },
  { id: "events", label: "Events" },
  { id: "news", label: "News" },
  { id: "needs", label: "Needs" },
  { id: "problems", label: "Problems" },
  { id: "groups", label: "Groups" },
  { id: "businesses", label: "Businesses" },
] as const;

/**
 * One village's page (plan, section 9): only that village's projects, promises, events and
 * news, plus what people here have asked for, its local groups and businesses. The words,
 * needs and groups live in content/villages/<village>.mdx; projects, promises, events, news
 * and photos stream in from the database, each section on its own.
 *
 * The village comes from the URL, so it is read inside Suspense: one shared shell serves
 * every link to this route. All three villages are prerendered (generateStaticParams), so
 * a first visit still gets the whole page's words in its HTML.
 */
export default function VillagePage({ params }: PageProps<"/villages/[village]">) {
  return (
    <Suspense fallback={<SectionLoading what="village" className="min-h-96" />}>
      {params.then(({ village }) => (
        <VillageContent village={village} />
      ))}
    </Suspense>
  );
}

function VillageContent({ village }: { village: string }) {
  if (!isVillage(village)) notFound();
  const content = getVillageContent(village);
  const name = VILLAGE_PAGE_NAMES[village];
  const tagline = VILLAGE_TAGLINES[village];
  const { Content } = content;

  return (
    <>
      <PageHeader
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Villages", href: VILLAGES_HREF },
          { label: name },
        ]}
        kicker={<Kweyol phrase={KWEYOL.everyVillage} />}
        title={name}
        lead={tagline}
      >
        <OtherVillages current={village} />
      </PageHeader>
      {content.sample ? <SampleNotice /> : null}
      {content.draft ? <DraftNotice /> : null}

      <nav aria-label="On this page" className="mb-8">
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                className="inline-flex min-h-11 items-center font-semibold text-action underline underline-offset-[0.2em] hover:text-action-hover"
              >
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="[&>figure:first-child]:mt-0">
        <Content />
      </div>
      <Suspense fallback={null}>
        <VillagePhotos village={village} />
      </Suspense>

      <div className="mt-12 space-y-14">
        <HomeSection id="projects" title={`Projects in ${name}`}>
          <Suspense fallback={<SectionLoading what="projects" className="min-h-48" />}>
            <VillageProjects village={village} />
          </Suspense>
        </HomeSection>

        <HomeSection id="promises" title="What we promised here" sub="From the draft manifesto">
          <Suspense fallback={<SectionLoading what="promises" className="min-h-48" />}>
            <Suspense fallback={<SectionLoading what="promises" className="min-h-48" />}>
              <VillagePromiseList village={village} />
            </Suspense>
          </Suspense>
        </HomeSection>

        <HomeSection id="events" title="Events" sub={<Kweyol phrase={KWEYOL.together} />}>
          <Suspense fallback={<SectionLoading what="events" className="min-h-32" />}>
            <VillageEvents village={village} />
          </Suspense>
        </HomeSection>

        <HomeSection id="news" title="News from here">
          <Suspense fallback={<SectionLoading what="updates" className="min-h-32" />}>
            <VillageNews village={village} />
          </Suspense>
        </HomeSection>

        <HomeSection id="needs" title="What people here have asked for">
          <VillageNeeds village={village} needs={content.needs} />
        </HomeSection>

        <HomeSection id="problems" title="Problems reported here">
          <Suspense fallback={<SectionLoading what="problems reported" className="min-h-32" />}>
            <VillageIssues village={village} />
          </Suspense>
        </HomeSection>

        <HomeSection id="groups" title="Local groups">
          <VillageGroups groups={content.groups} />
        </HomeSection>

        <HomeSection id="businesses" title="Local businesses">
          <VillageBusinesses village={village} />
        </HomeSection>
      </div>

      <Suspense
        fallback={
          <PageFoot
            path={villagePath(village)}
            shareText={`${name}: ${SITE.name}`}
            contentUpdated={content.lastUpdated}
          />
        }
      >
        <VillageFoot village={village} lastUpdated={content.lastUpdated} />
      </Suspense>
    </>
  );
}

/** "Last updated" from this village's own data (not the whole site's), or its words. */
async function VillageFoot({ village, lastUpdated }: { village: Village; lastUpdated: string }) {
  await connection();
  let fromData: Date | null = null;
  try {
    fromData = await getVillageLatestChange(village);
  } catch (error) {
    console.error(`Village ${village}: could not read the latest change`, error);
  }
  return (
    <PageFoot
      path={villagePath(village)}
      shareText={`${VILLAGE_PAGE_NAMES[village]}: ${SITE.name}`}
      contentUpdated={newestDate(fromData, toDate(lastUpdated)) ?? lastUpdated}
    />
  );
}

function OtherVillages({ current }: { current: Village }) {
  return (
    <nav aria-label="Other villages" className="mt-4">
      <ul className="flex flex-wrap gap-2">
        {VILLAGES.filter((v) => v !== current).map((v) => (
          <li key={v}>
            <NextLink
              href={villagePath(v)}
              className="inline-flex min-h-11 items-center rounded-md border-2 border-rule px-3 font-semibold text-action hover:border-action"
            >
              {VILLAGE_PAGE_NAMES[v]}
            </NextLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
