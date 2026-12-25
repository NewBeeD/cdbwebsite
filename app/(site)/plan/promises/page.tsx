import type { Metadata } from "next";
import { Suspense } from "react";
import { SectionLoading } from "@/components/home/Section";
import { PromiseStatusKey } from "@/components/promises/PromiseList";
import { PromiseTracker } from "@/components/promises/PromiseTracker";
import { Kweyol, PageFoot, PageHeader } from "@/components/site";
import { Link } from "@/components/ui";
import { KWEYOL } from "@/lib/kweyol";
import { pageMetadata } from "@/lib/metadata";
import { PAST_PROMISES_PATH, PROMISES_PATH } from "@/lib/promises";
import { SITE } from "@/lib/site";

const TITLE = "What I said vs. what's happened";
const DESCRIPTION =
  "Every promise from the manifesto, for Colihaut, Dublanc, Syndicate and Bioche, with its status today and the reason whenever one changes.";

export const metadata: Metadata = pageMetadata({
  title: "Promise tracker",
  description: DESCRIPTION,
  path: PROMISES_PATH,
});

/** When the words on this page last changed. Update it when you edit the copy. */
const COPY_UPDATED = "2026-12-25";

/**
 * The promise tracker (plan, section 6): every promise with its status (Not started,
 * Working on it, Advocating, Done, Changed with the reason), its plan and project, and its
 * full history. Filters live in the URL, so a filtered list can be shared as a link.
 */
export default function PromisesPage({ searchParams }: PageProps<"/plan/promises">) {
  return (
    <>
      <PageHeader
        crumbs={[
          { label: "Home", href: "/" },
          { label: "The Plan", href: "/plan" },
          { label: "Promises" },
        ]}
        kicker={<Kweyol phrase={KWEYOL.ourPlan} />}
        title={TITLE}
        lead="Every promise from the manifesto, and what has happened since. If a promise changes, it says so here, with the reason. Nothing is changed quietly."
      />
      <PromiseStatusKey className="mb-8" />
      <Suspense fallback={<SectionLoading what="promises" className="min-h-72" />}>
        <PromiseTracker searchParams={searchParams} />
      </Suspense>

      <p className="mt-10 max-w-[65ch] text-pretty text-ink-muted">
        The promises carry no number targets. Progress shows in the{" "}
        <Link href="/projects">project tracker</Link>, where each bar is worked out from finished
        milestones. Read each plan in full in <Link href="/plan">The Plan</Link>.
      </p>
      <p className="mt-3 max-w-[65ch] text-pretty text-ink-muted">
        Also kept: <Link href={PAST_PROMISES_PATH}>a record of past government promises</Link> for
        the constituency, each with its source and date.
      </p>

      <PageFoot
        path={PROMISES_PATH}
        shareText={`${TITLE}: ${SITE.name}`}
        sources={["promises", "projects"]}
        contentUpdated={COPY_UPDATED}
      />
    </>
  );
}
