import type { Metadata } from "next";
import NextLink from "@/components/ui/NextLink";
import { notFound } from "next/navigation";
import { DraftNotice } from "@/components/content/DraftNotice";
import { SampleNotice } from "@/components/content/SampleNotice";
import { ChangeHistory } from "@/components/plan/ChangeHistory";
import { LinkedProjects } from "@/components/plan/LinkedProjects";
import { PlanDownloads } from "@/components/plan/PlanDownloads";
import { PlanPromises } from "@/components/plan/PlanPromises";
import { PageFoot, PageHeader } from "@/components/site";
import { PinIcon } from "@/components/ui/icons";
import { getPlan, PLANS } from "@/content/manifesto";
import { formatDate } from "@/lib/dates";
import { isPlanSlug, PLAN_SLUGS } from "@/lib/manifesto";
import { pageMetadata } from "@/lib/metadata";
import { placeLabel } from "@/lib/places";
import { SITE } from "@/lib/site";

export function generateStaticParams() {
  return PLAN_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/plan/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  if (!isPlanSlug(slug)) return {};
  const plan = getPlan(slug);
  return pageMetadata({
    title: plan.title,
    description: plan.summary,
    path: `/plan/${slug}`,
    ownImage: true,
  });
}

/**
 * One plan of the manifesto (plan, section 3): the problem (with what people said), what
 * is proposed, the jobs it creates, who benefits, how it is paid for, what can be done now
 * versus what needs government, then the tracker's linked projects and the change history.
 */
export default async function PlanDetailPage({ params }: PageProps<"/plan/[slug]">) {
  const { slug } = await params;
  if (!isPlanSlug(slug)) notFound();
  const plan = getPlan(slug);
  const { Content } = plan;
  const prev = PLANS[plan.number - 2];
  const next = PLANS[plan.number];
  const path = `/plan/${slug}`;

  return (
    <>
      <PageHeader
        crumbs={[
          { label: "Home", href: "/" },
          { label: "The Plan", href: "/plan" },
          { label: plan.title },
        ]}
        kicker={`Plan ${plan.number} of ${PLANS.length}`}
        title={plan.title}
        lead={plan.summary}
      >
        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <PinIcon size={16} className="shrink-0" />
            {placeLabel(plan.villages)}
          </span>
          <span>
            Last changed{" "}
            <time dateTime={plan.lastUpdated} className="font-semibold text-ink">
              {formatDate(plan.lastUpdated)}
            </time>
            .{" "}
            <a
              href="#changes"
              className="inline-flex min-h-11 items-center font-medium text-action underline underline-offset-[0.2em] hover:text-action-hover"
            >
              See what changed
            </a>
          </span>
        </p>
      </PageHeader>

      {plan.sample ? <SampleNotice what="This plan" /> : null}
      {plan.draft ? <DraftNotice what="This plan" /> : null}

      <div className="[&>h2:first-child]:mt-0">
        <Content />
      </div>

      <PlanPromises slug={slug} />
      <LinkedProjects slug={slug} />
      <ChangeHistory changes={plan.changes} />

      <nav aria-label="Other plans" className="mt-12 grid gap-3 sm:grid-cols-2">
        {prev ? <PlanStep plan={prev} label="Previous plan" /> : <span />}
        {next ? <PlanStep plan={next} label="Next plan" align="end" /> : null}
      </nav>

      <PlanDownloads className="mt-10" />

      <PageFoot
        path={path}
        shareText={`${plan.title}: ${SITE.name}'s plan`}
        sources={["projects", "milestones", "advocacy", "promises"]}
        contentUpdated={plan.lastUpdated}
      />
    </>
  );
}

function PlanStep({
  plan,
  label,
  align = "start",
}: {
  plan: { slug: string; number: number; title: string };
  label: string;
  align?: "start" | "end";
}) {
  return (
    <NextLink
      href={`/plan/${plan.slug}`}
      className={`flex min-h-11 flex-col rounded-md border-2 border-rule-soft px-4 py-3 hover:border-action ${align === "end" ? "sm:items-end sm:text-right" : ""}`}
    >
      <span className="text-sm text-ink-muted">{label}</span>
      <span className="font-semibold text-action underline underline-offset-[0.2em]">
        {plan.number}. {plan.title}
      </span>
    </NextLink>
  );
}
