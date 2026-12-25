import type { Metadata } from "next";
import { DraftNotice } from "@/components/content/DraftNotice";
import { SampleNotice } from "@/components/content/SampleNotice";
import { PlanDownloads } from "@/components/plan/PlanDownloads";
import { PlanTile } from "@/components/plan/PlanTile";
import { Kweyol, PageFoot, PageHeader } from "@/components/site";
import { Link } from "@/components/ui";
import { PLANS } from "@/content/manifesto";
import Overview, { frontmatter } from "@/content/plan-overview.mdx";
import { parsePageFrontmatter } from "@/lib/content";
import { KWEYOL } from "@/lib/kweyol";
import { newestPlanUpdate } from "@/lib/manifesto";
import { pageMetadata } from "@/lib/metadata";
import { PROMISES_PATH } from "@/lib/promises";
import { SITE } from "@/lib/site";

const page = parsePageFrontmatter("plan-overview.mdx", frontmatter);

export const metadata: Metadata = pageMetadata({
  title: page.title,
  description: page.description,
  path: "/plan",
});

/**
 * The manifesto on one page (plan, section 3): the plans at a glance as tiles, the way to
 * each village's promises, then what people said, the UWP pillars and the promise
 * (content/plan-overview.mdx).
 */
const WORDS = [
  "Zero",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
];

/** "Eight", not "8", at the start of a sentence. */
function countWord(n: number): string {
  return WORDS[n] ?? String(n);
}

export default function PlanPage() {
  const updated = newestPlanUpdate([...PLANS, page]) ?? page.lastUpdated;
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: page.title }]}
        kicker={<Kweyol phrase={KWEYOL.ourPlan} />}
        title={page.title}
        lead={`${countWord(PLANS.length)} plans, built on what you told me at your doors. Each plan says what the problem is, what I propose, and the jobs and opportunities it creates.`}
      />
      {PLANS.some((p) => p.sample) ? <SampleNotice what="The Plan" /> : null}
      {page.draft || PLANS.some((p) => p.draft) ? <DraftNotice what="The Plan" /> : null}

      <h2 id="glance-title" className="mb-4 text-2xl font-bold">
        Our plans at a glance
      </h2>
      <ol aria-labelledby="glance-title" className="grid gap-4 md:grid-cols-2">
        {PLANS.map((plan) => (
          <PlanTile key={plan.slug} plan={plan} />
        ))}
      </ol>

      <section
        aria-labelledby="by-village-title"
        className="mt-10 rounded-md bg-ground-2 px-4 py-5 sm:px-6"
      >
        <h2 id="by-village-title" className="text-2xl font-bold">
          Our four communities
        </h2>
        <p className="mt-2 max-w-[60ch] text-pretty">
          Every community has its own story and its own needs. See what we will do in Colihaut,
          Dublanc, Syndicate and Bioche.
        </p>
        <p className="mt-3">
          <Link href="/plan/villages" className="min-h-11 items-center">
            See the promises for each community
          </Link>
        </p>
      </section>

      <section
        aria-labelledby="tracker-title"
        className="mt-4 rounded-md bg-ground-2 px-4 py-5 sm:px-6"
      >
        <h2 id="tracker-title" className="text-2xl font-bold">
          What I said vs. what&rsquo;s happened
        </h2>
        <p className="mt-2 max-w-[60ch] text-pretty">
          Every promise, with where it stands today: not started, working on it, advocating, done,
          or changed, and if it changed, why.
        </p>
        <p className="mt-3">
          <Link href={PROMISES_PATH} className="min-h-11 items-center">
            Open the promise tracker
          </Link>
        </p>
      </section>

      <div className="mt-2">
        <Overview />
      </div>

      <p className="mt-8 max-w-[65ch] text-pretty text-ink-muted">
        The plans carry no number targets. Progress is shown in the{" "}
        <Link href="/projects">project tracker</Link>, where each bar is worked out from finished
        milestones.
      </p>

      <PlanDownloads className="mt-8" />

      <PageFoot path="/plan" shareText={`${page.title}: ${SITE.name}`} contentUpdated={updated} />
    </>
  );
}
