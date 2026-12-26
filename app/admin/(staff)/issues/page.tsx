import type { Metadata } from "next";
import NextLink from "next/link";
import { Card, EmptyState, IssueStatusBadge, Link, SampleTag, Tag } from "@/components/ui";
import { requireStaff } from "@/lib/auth/staff";
import { formatDateTime } from "@/lib/dates";
import { getIssuesAdmin, type IssueAdminRow } from "@/lib/get-involved.server";
import { ISSUE_KIND_SHORT, ISSUES_PATH } from "@/lib/issues";
import { VILLAGE_LABELS } from "@/lib/places";
import { Notice } from "../_components/notice";

export const metadata: Metadata = { title: "Problems reported" };

/**
 * Reported problems: waiting to be read first (oldest first), then the published ones.
 * Admin and editors. Who reported a problem is private and stays here.
 */
export default async function IssuesAdminPage({ searchParams }: PageProps<"/admin/issues">) {
  await requireStaff("issues");
  const [{ waiting, published }, params] = await Promise.all([getIssuesAdmin(), searchParams]);

  const card = (i: IssueAdminRow) => (
    <li key={i.id}>
      <Card as="article" className="flex flex-col gap-2">
        <h3 className="text-xl font-bold">
          <NextLink href={`/admin/issues/${i.number}`}>
            #{i.number} {ISSUE_KIND_SHORT[i.kind]}, {VILLAGE_LABELS[i.village]}
          </NextLink>
          {i.isSample ? <SampleTag className="ms-2 align-middle" /> : null}
        </h3>
        <p className="text-ink-muted">{i.place}</p>
        <p className="line-clamp-2 max-w-[65ch]">{i.description}</p>
        <div className="flex flex-wrap items-center gap-3">
          {i.published ? <IssueStatusBadge status={i.status} /> : <Tag>Waiting to be read</Tag>}
          {i.photoPath ? <Tag>{i.photoPublic ? "Photo shown" : "Photo, hidden"}</Tag> : null}
          <span className="text-sm text-ink-muted">
            Reported{" "}
            <time dateTime={i.reportedAt.toISOString()}>{formatDateTime(i.reportedAt)}</time>
          </span>
        </div>
      </Card>
    </li>
  );

  return (
    <main className="flex flex-col gap-8">
      <Notice code={params.notice} />
      <header>
        <h1 className="text-3xl font-bold">Problems reported</h1>
        <p className="mt-1 max-w-[65ch] text-ink-muted">
          Read each report, tidy the words if they name a person or a home, then publish it on the{" "}
          <Link href={ISSUES_PATH}>public Issues list</Link> and keep its status up to date. Who
          reported it is never shown in public.
        </p>
      </header>

      <section aria-labelledby="waiting-heading" className="flex flex-col gap-3">
        <h2 id="waiting-heading" className="text-2xl font-bold">
          Waiting to be read ({waiting.length})
        </h2>
        {waiting.length ? (
          <ol className="flex flex-col gap-4">{waiting.map(card)}</ol>
        ) : (
          <EmptyState title="Nothing is waiting.">
            New reports from the website show here.
          </EmptyState>
        )}
      </section>

      <section aria-labelledby="published-heading" className="flex flex-col gap-3">
        <h2 id="published-heading" className="text-2xl font-bold">
          On the Issues list ({published.length})
        </h2>
        {published.length ? (
          <ol className="flex flex-col gap-4">{published.map(card)}</ol>
        ) : (
          <p className="text-ink-muted">None yet.</p>
        )}
      </section>
    </main>
  );
}
