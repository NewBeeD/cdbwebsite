import type { Metadata } from "next";
import { Suspense } from "react";
import { SectionLoading } from "@/components/home/Section";
import { StatusKey } from "@/components/projects/StatusKey";
import { Tracker } from "@/components/projects/Tracker";
import { Kweyol, PageFoot, PageHeader } from "@/components/site";
import { KWEYOL } from "@/lib/kweyol";
import { pageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Projects",
  description:
    "Every project in Colihaut, Dublanc (including Syndicate) and Bioche, with honest progress worked out from finished milestones and the money raised for each.",
  path: "/projects",
});

/** When the words on this page last changed. Update it when you edit the copy. */
const COPY_UPDATED = "2026-12-22";

/**
 * The project tracker (plan, section 4): every project as a card with its status, place,
 * plan, milestone bar (or action count for Advocating) and money bar, filtered by village,
 * plan and status. Filters live in the URL, so a filtered list can be shared as a link.
 */
export default function ProjectsPage({ searchParams }: PageProps<"/projects">) {
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Projects" }]}
        kicker={<Kweyol phrase={KWEYOL.whatWeAreDoing} />}
        title="Projects"
        lead="Every project, with honest progress. Each bar is worked out from the milestones that are done. Nobody types in a percentage."
      />
      <StatusKey className="mb-8" />
      <Suspense fallback={<SectionLoading what="projects" className="min-h-72" />}>
        <Tracker searchParams={searchParams} />
      </Suspense>
      <PageFoot
        path="/projects"
        shareText={`Projects: ${SITE.name}`}
        sources={["projects", "milestones", "advocacy", "money"]}
        contentUpdated={COPY_UPDATED}
      />
    </>
  );
}
