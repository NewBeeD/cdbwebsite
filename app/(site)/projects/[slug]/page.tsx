import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { SectionLoading, SectionUnavailable } from "@/components/home/Section";
import { MoneyBar } from "@/components/projects/MoneyBar";
import {
  AdvocacyLog,
  HelpButtons,
  MilestoneChecklist,
  MoneyBox,
  Partners,
  Photos,
  Problems,
  Timeline,
  UpdatesLog,
  Volunteers,
  WhatAndWhy,
} from "@/components/projects/ProjectDetail";
import { PageFoot, PageHeader } from "@/components/site";
import {
  ActionTally,
  Banner,
  Link,
  LINK_CLASSES,
  ProgressBar,
  SampleTag,
  StatusBadge,
} from "@/components/ui";
import { PinIcon } from "@/components/ui/icons";
import { getPlan } from "@/content/manifesto";
import { cx } from "@/lib/cx";
import { isPlanSlug } from "@/lib/manifesto";
import { pageMetadata } from "@/lib/metadata";
import { placeLabel, toDesignStatus } from "@/lib/places";
import { getProjectMeta, getProjectPage, type ProjectPage } from "@/lib/projects.server";
import { SITE } from "@/lib/site";

export async function generateMetadata({
  params,
}: PageProps<"/projects/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  await connection();
  const path = `/projects/${slug}`;
  try {
    const meta = await getProjectMeta(slug);
    if (meta) return pageMetadata({ title: meta.name, description: meta.summary, path });
  } catch (error) {
    console.error("Project page: could not load the title", error);
  }
  return pageMetadata({ title: "Project", path });
}

/**
 * One project's own page (plan, section 4). The project's slug is only known at request
 * time (projects live in the database), so everything below the frame streams in.
 */
export default function ProjectDetailPage({ params }: PageProps<"/projects/[slug]">) {
  return (
    <Suspense fallback={<SectionLoading what="project" className="min-h-96" />}>
      {params.then(({ slug }) => (
        <ProjectContent slug={slug} />
      ))}
    </Suspense>
  );
}

async function ProjectContent({ slug }: { slug: string }) {
  await connection();
  let project: ProjectPage | null;
  try {
    project = await getProjectPage(slug);
  } catch (error) {
    console.error(`Project ${slug}: could not load`, error);
    return <SectionUnavailable what="project" />;
  }
  if (!project) notFound();

  const status = toDesignStatus(project.status);
  const plan = project.planSlug && isPlanSlug(project.planSlug) ? getPlan(project.planSlug) : null;
  const path = `/projects/${project.slug}`;

  return (
    <>
      <PageHeader
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Projects", href: "/projects" },
          { label: project.name },
        ]}
        kicker={
          <span className="flex flex-wrap items-center gap-3">
            <StatusBadge status={status} />
            {project.isSample ? <SampleTag /> : null}
          </span>
        }
        title={project.name}
        lead={project.summary}
      >
        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <PinIcon size={16} className="shrink-0" />
            {placeLabel(project.villages, project.place)}
          </span>
          {plan ? (
            <span>
              Part of the plan{" "}
              <Link href={`/plan/${plan.slug}`} className="min-h-11 items-center">
                {plan.title}
              </Link>
            </span>
          ) : null}
        </p>
      </PageHeader>

      {project.isSample ? (
        <Banner variant="warning" title="Sample project, not real" className="mb-8">
          This project is test data, so you can see how the tracker works. Its names, numbers and
          dates are made up.
        </Banner>
      ) : null}

      {project.status === "on_hold" ? (
        <Banner variant="warning" title="On hold" className="mb-8">
          {project.holdReason ?? "The reason is being written up."}
        </Banner>
      ) : null}

      <div className="grid gap-8 rounded-md border-2 border-rule-soft bg-ground-2 px-4 py-5 sm:px-6 md:grid-cols-2">
        <div>
          <h2 className="mb-2 font-bold">
            {project.status === "advocating" ? "Pushing for it" : "Progress"}
          </h2>
          {project.status === "advocating" ? (
            <ActionTally actions={project.actions} />
          ) : (
            <ProgressBar milestones={project.milestones} label={`Progress on ${project.name}`} />
          )}
        </div>
        <div>
          <h2 className="mb-2 font-bold">Money</h2>
          {project.money.budgetCents === null && project.money.raisedCents === 0 ? (
            <p className="text-ink-muted">
              {project.status === "advocating"
                ? "Government pays for this. No money is being raised."
                : "Not costed yet, and nothing raised so far."}
            </p>
          ) : (
            <MoneyBar
              size="lg"
              raisedCents={project.money.raisedCents}
              budgetCents={project.money.budgetCents}
              label={`Money raised for ${project.name}`}
            />
          )}
          <p className="mt-2">
            <a href="#money" className={cx(LINK_CLASSES, "inline-flex min-h-11 items-center")}>
              See the money box
            </a>
          </p>
        </div>
      </div>

      <HelpButtons project={project} className="mt-6" />

      <WhatAndWhy project={project} />
      <MilestoneChecklist project={project} />
      <AdvocacyLog project={project} />
      <MoneyBox project={project} />
      <Timeline project={project} now={new Date()} />
      <Partners project={project} />
      <Photos project={project} />
      <UpdatesLog project={project} />
      <Volunteers project={project} />
      <Problems project={project} />

      <HelpButtons project={project} className="mt-12" />

      <p className="mt-8">
        <Link href="/projects" className="min-h-11 items-center">
          Back to every project
        </Link>
      </p>

      <PageFoot
        path={path}
        shareText={`${project.name}: ${SITE.name}`}
        contentUpdated={project.lastChanged}
      />
    </>
  );
}
