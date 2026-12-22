import type { Metadata } from "next";
import { SampleNotice } from "@/components/content/SampleNotice";
import { PlanDownloads } from "@/components/plan/PlanDownloads";
import { PlanTile } from "@/components/plan/PlanTile";
import { Kweyol, PageFoot, PageHeader } from "@/components/site";
import { Link } from "@/components/ui";
import { PLANS } from "@/content/manifesto";
import { KWEYOL } from "@/lib/kweyol";
import { newestPlanUpdate } from "@/lib/manifesto";
import { pageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";

const TITLE = "The Plan";
const DESCRIPTION =
  "Seven plans for Colihaut, Dublanc (including Syndicate) and Bioche, in plain words, with what can be done now and what needs government.";

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/plan",
});

/** When the words on this page last changed. Update it when you edit the copy. */
const COPY_UPDATED = "2026-12-22";

/** The manifesto on one page (plan, section 3): seven tiles, then promises by village. */
export default function PlanPage() {
  const updated = newestPlanUpdate(PLANS) ?? COPY_UPDATED;
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: TITLE }]}
        kicker={<Kweyol phrase={KWEYOL.ourPlan} />}
        title={TITLE}
        lead="Seven plans, in plain words. Each one says what the problem is, what I propose, who benefits, how it will be paid for, and what I can do now versus what needs government."
      />
      {PLANS.some((p) => p.sample) ? <SampleNotice what="The Plan" /> : null}

      <ol aria-label="The seven plans" className="grid gap-4 md:grid-cols-2">
        {PLANS.map((plan) => (
          <PlanTile key={plan.slug} plan={plan} />
        ))}
      </ol>

      <section
        aria-labelledby="by-village-title"
        className="mt-10 rounded-md border-2 border-hull bg-ground-2 px-4 py-5 sm:px-6"
      >
        <h2 id="by-village-title" className="text-2xl font-bold">
          Find your village&rsquo;s promises
        </h2>
        <p className="mt-2 max-w-[60ch] text-pretty">
          Every promise made to Colihaut, Dublanc (including Syndicate) and Bioche, listed village
          by village.
        </p>
        <p className="mt-3">
          <Link href="/plan/villages" className="min-h-11 items-center">
            See the promises by village
          </Link>
        </p>
      </section>

      <p className="mt-8 max-w-[65ch] text-pretty text-ink-muted">
        The plans carry no number targets. Progress is shown in the{" "}
        <Link href="/projects">project tracker</Link>, where each bar is worked out from finished
        milestones.
      </p>

      <PlanDownloads className="mt-8" />

      <PageFoot path="/plan" shareText={`${TITLE}: ${SITE.name}`} contentUpdated={updated} />
    </>
  );
}
