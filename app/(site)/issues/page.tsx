import type { Metadata } from "next";
import { Suspense } from "react";
import { SectionLoading } from "@/components/home/Section";
import { IssueStatusKey } from "@/components/issues/IssueList";
import { IssueTracker } from "@/components/issues/IssueTracker";
import { PageFoot, PageHeader } from "@/components/site";
import { ButtonLink, Link } from "@/components/ui";
import { GET_INVOLVED_PATH, REPORT_PATH } from "@/lib/get-involved";
import { ISSUES_PATH } from "@/lib/issues";
import { pageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";

const DESCRIPTION =
  "Problems reported in Colihaut, Dublanc, Syndicate and Bioche: broken roads, lights out, water and drains. What was reported, who it was passed to, and what has been fixed.";

export const metadata: Metadata = pageMetadata({
  title: "Problems reported",
  description: DESCRIPTION,
  path: ISSUES_PATH,
});

/** When the words on this page last changed. Update it when you edit the copy. */
const COPY_UPDATED = "2026-12-25";

/**
 * The public Issues list (plan, section 11): every published report with its status, and
 * who it was passed to. Reports show only after staff have read them; who reported a
 * problem is never shown. Filters live in the URL, so a filtered list can be shared.
 */
export default function IssuesPage({ searchParams }: PageProps<"/issues">) {
  return (
    <>
      <PageHeader
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Get involved", href: GET_INVOLVED_PATH },
          { label: "Problems reported" },
        ]}
        title="Problems reported"
        lead="Broken roads, lights out, water and drains: what people have reported, who we passed it to, and what has been fixed. We keep asking until it is."
      />
      <div className="mb-8 flex flex-col gap-4">
        <ButtonLink href={REPORT_PATH} className="self-start">
          Report a problem
        </ButtonLink>
        <IssueStatusKey />
      </div>
      <Suspense fallback={<SectionLoading what="problems" className="min-h-72" />}>
        <IssueTracker searchParams={searchParams} />
      </Suspense>

      <p className="mt-10 max-w-[65ch] text-pretty text-ink-muted">
        Each report is read before it shows here, and we never show who sent it in. Most of these
        are for government to fix; when one becomes a project of ours, it links to the{" "}
        <Link href="/projects">project tracker</Link>.
      </p>

      <PageFoot
        path={ISSUES_PATH}
        shareText={`Problems reported, and what has been done: ${SITE.name}`}
        sources={["issues"]}
        contentUpdated={COPY_UPDATED}
      />
    </>
  );
}
