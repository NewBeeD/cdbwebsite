import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DraftNotice } from "@/components/content/DraftNotice";
import { SampleNotice } from "@/components/content/SampleNotice";
import { SectionLoading, SectionUnavailable } from "@/components/home/Section";
import { FundTotals } from "@/components/money/FundTotals";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { PageFoot, PageHeader } from "@/components/site";
import { EmptyState, SampleTag } from "@/components/ui";
import { getPlan } from "@/content/manifesto";
import FundText, { frontmatter } from "@/content/fund.mdx";
import { parsePageFrontmatter } from "@/lib/content";
import { PLAN_SLUGS, type PlanSlug } from "@/lib/manifesto";
import { pageMetadata } from "@/lib/metadata";
import { getTrackerProjects, type TrackerProject } from "@/lib/projects.server";
import { SITE } from "@/lib/site";

const page = parsePageFrontmatter("fund.mdx", frontmatter);

export const metadata: Metadata = pageMetadata({
  title: page.title,
  description: page.description,
  path: "/fund",
});

const planTitle = (slug: string | null) =>
  slug && (PLAN_SLUGS as readonly string[]).includes(slug) ? getPlan(slug as PlanSlug).title : null;

/**
 * The Constituency Development Fund (plan, section 13), in the Fund's own paint
 * (data-brand="fund") so it never reads as part of the campaign. Its money comes only from
 * the fund books and is never added to the campaign's. The words live in content/fund.mdx.
 * A placeholder for the Fund's own site (Build Prompt 8.1), which replaces it later.
 */
export default function FundPage() {
  return (
    <div data-brand="fund" className="text-ink">
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "The Fund" }]}
        kicker="Independent of any party or government"
        title={page.title}
        lead="Our community paying for its own progress, with open books."
      />
      {page.sample ? <SampleNotice /> : null}
      {page.draft ? <DraftNotice /> : null}

      <section aria-labelledby="fund-money" className="mb-10">
        <h2 id="fund-money" className="display mt-0 mb-3 text-2xl text-night">
          The Fund&rsquo;s money
        </h2>
        <Suspense fallback={<SectionLoading what="the Fund's money" className="min-h-40" />}>
          <FundTotals />
        </Suspense>
      </section>

      <div className="[&>h2:first-child]:mt-0">
        <FundText />
      </div>

      <section aria-labelledby="fund-projects" className="mt-10">
        <h2 id="fund-projects" className="display mb-3 text-2xl text-night">
          Projects the Fund pays for
        </h2>
        <Suspense fallback={<SectionLoading what="the Fund's projects" className="min-h-40" />}>
          <FundProjects />
        </Suspense>
      </section>

      <PageFoot
        path="/fund"
        shareText={`The ${SITE.fundName}`}
        sources={["money", "reconciliations", "projects", "milestones"]}
        contentUpdated={page.lastUpdated}
      />
    </div>
  );
}

async function FundProjects() {
  await connection();
  let projects: TrackerProject[];
  try {
    projects = (await getTrackerProjects()).filter((p) => p.bucket === "fund");
  } catch (error) {
    console.error("Fund: could not load its projects", error);
    return <SectionUnavailable what="the Fund's projects" />;
  }
  if (projects.length === 0) {
    return (
      <EmptyState title="No Fund projects yet">
        When the Fund takes on a project, it shows here with its milestones and money.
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
    </>
  );
}
