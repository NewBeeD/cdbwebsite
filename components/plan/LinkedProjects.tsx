import { connection } from "next/server";
import { Suspense } from "react";
import { SectionLoading, SectionUnavailable } from "@/components/home/Section";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { EmptyState, Link } from "@/components/ui";
import type { PlanSlug } from "@/lib/manifesto";
import { getPlanProjects } from "@/lib/plan.server";
import { FUND_HREF, SITE } from "@/lib/site";

/** The tracker's projects under this plan, each with its milestone bar or action count. */
export function LinkedProjects({ slug }: { slug: PlanSlug }) {
  return (
    <section aria-labelledby="linked-title" className="mt-12">
      <h2 id="linked-title" className="mb-1 text-2xl font-bold">
        Linked projects
      </h2>
      <p className="mb-4 text-ink-muted">
        The work under this plan, from the project tracker. Bars fill as milestones are done.
      </p>
      <Suspense fallback={<SectionLoading what="linked projects" className="min-h-40" />}>
        <ProjectList slug={slug} />
      </Suspense>
    </section>
  );
}

async function ProjectList({ slug }: { slug: PlanSlug }) {
  await connection();
  let projects;
  try {
    projects = await getPlanProjects(slug);
  } catch (error) {
    console.error(`Plan ${slug}: could not load linked projects`, error);
    return <SectionUnavailable what="linked projects" />;
  }

  if (projects.length === 0) {
    return (
      <EmptyState title="No projects under this plan yet">
        When a project under this plan starts, it shows here with its progress.
      </EmptyState>
    );
  }

  const fundProjects = projects.filter((p) => p.bucket === "fund");
  return (
    <>
      <ul className="grid gap-4 sm:grid-cols-2">
        {projects.map((p) => (
          <ProjectCard key={p.slug} project={p} />
        ))}
      </ul>
      {fundProjects.length > 0 ? (
        <p className="mt-4 max-w-[65ch] text-pretty text-ink-muted">
          {fundProjects.map((p) => `“${p.name}”`).join(", ")}{" "}
          {fundProjects.length === 1 ? "keeps its" : "keep their"} money in the {SITE.fundName}
          &rsquo;s own books, separate from the campaign&rsquo;s.{" "}
          <Link href={FUND_HREF} prefetch={false}>
            About the Fund
          </Link>
        </p>
      ) : null}
    </>
  );
}
