import type { Metadata } from "next";
import NextLink from "@/components/ui/NextLink";
import { notFound } from "next/navigation";
import { SampleNotice } from "@/components/content/SampleNotice";
import { PageFoot, PageHeader } from "@/components/site";
import { getPolicy, POLICIES } from "@/content/policies";
import { formatDate } from "@/lib/dates";
import { pageMetadata } from "@/lib/metadata";
import { isPolicySlug, POLICY_SLUGS, policyPath } from "@/lib/policies";
import { SITE } from "@/lib/site";

export function generateStaticParams() {
  return POLICY_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/policies/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  if (!isPolicySlug(slug)) return {};
  const policy = getPolicy(slug);
  return pageMetadata({
    title: policy.title,
    description: policy.description,
    path: policyPath(slug),
  });
}

/**
 * One policy page (plan, section 16). The words live in content/policies/<slug>.mdx;
 * blanks still to be decided (like the EC$___ limits) stay visible as "To do" boxes.
 */
export default async function PolicyPage({ params }: PageProps<"/policies/[slug]">) {
  const { slug } = await params;
  if (!isPolicySlug(slug)) notFound();
  const policy = getPolicy(slug);
  const { Content } = policy;
  const path = policyPath(slug);

  return (
    <>
      <PageHeader
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Policies", href: "/policies" },
          { label: policy.title },
        ]}
        title={policy.title}
        lead={policy.description}
      >
        <p className="mt-3 text-ink-muted">
          Last changed{" "}
          <time dateTime={policy.lastUpdated} className="font-semibold text-ink">
            {formatDate(policy.lastUpdated)}
          </time>
          .
        </p>
      </PageHeader>

      {policy.sample ? <SampleNotice what="This policy" /> : null}

      <div className="[&>h2:first-child]:mt-0">
        <Content />
      </div>

      <nav aria-labelledby="other-policies" className="mt-12">
        <h2 id="other-policies" className="mb-2 text-lg font-bold">
          Other policies
        </h2>
        <ul className="flex flex-wrap gap-x-6">
          {POLICIES.filter((p) => p.slug !== slug).map((p) => (
            <li key={p.slug}>
              <NextLink
                href={policyPath(p.slug)}
                className="inline-flex min-h-11 items-center font-medium text-action underline underline-offset-[0.2em] hover:text-action-hover"
              >
                {p.title}
              </NextLink>
            </li>
          ))}
        </ul>
      </nav>

      <PageFoot
        path={path}
        shareText={`${policy.title}: ${SITE.name}`}
        contentUpdated={policy.lastUpdated}
      />
    </>
  );
}
