import type { Metadata } from "next";
import NextLink from "@/components/ui/NextLink";
import { PageFoot, PageHeader } from "@/components/site";
import { POLICIES } from "@/content/policies";
import { newestDate } from "@/lib/last-updated";
import { toDate } from "@/lib/dates";
import { pageMetadata } from "@/lib/metadata";
import { policyPath } from "@/lib/policies";
import { SITE } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Policies",
  description:
    "How this website treats your information, gifts, progress and money, and how it works for everyone.",
  path: "/policies",
});

/** The newest change to any policy dates this list. */
const COPY_UPDATED = newestDate(...POLICIES.map((p) => toDate(p.lastUpdated)))!;

/** The policy pages in one list (the footer links to each one directly). */
export default function PoliciesPage() {
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Policies" }]}
        title="Policies"
        lead="The rules we hold ourselves to, in plain words."
      />
      <ul className="grid gap-3 sm:grid-cols-2">
        {POLICIES.map((p) => (
          <li key={p.slug}>
            <NextLink
              href={policyPath(p.slug)}
              className="flex h-full min-h-11 flex-col gap-1 rounded-md border-2 border-rule-soft px-4 py-3 hover:border-action"
            >
              <span className="font-semibold text-action underline underline-offset-[0.2em]">
                {p.title}
              </span>
              <span className="text-sm text-ink-muted">{p.description}</span>
            </NextLink>
          </li>
        ))}
      </ul>
      <PageFoot
        path="/policies"
        shareText={`Policies: ${SITE.name}`}
        contentUpdated={COPY_UPDATED}
      />
    </>
  );
}
