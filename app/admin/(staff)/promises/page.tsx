import type { Metadata } from "next";
import NextLink from "next/link";
import {
  Banner,
  ButtonLink,
  EmptyState,
  Link,
  LINK_CLASSES,
  PromiseStatusBadge,
  SampleTag,
} from "@/components/ui";
import { requireStaff } from "@/lib/auth/staff";
import { formatDateTime } from "@/lib/dates";
import { PAST_PROMISES_PATH, promisePlace, PROMISES_PATH } from "@/lib/promises";
import { listPromisesAdmin } from "@/lib/promises.server";

export const metadata: Metadata = { title: "Promises" };

/**
 * The promise tracker's promises, in the manifesto's order. Admin or editor. A promise is
 * never deleted: when one is dropped, mark it Changed and say why.
 */
export default async function PromisesAdminPage() {
  await requireStaff("promises");
  const promises = await listPromisesAdmin();
  return (
    <main className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">Promises</h1>
        <p className="max-w-[65ch] text-ink-muted">
          Every promise on the public <Link href={PROMISES_PATH}>promise tracker</Link>, the village
          pages and the plans. Changing a promise&rsquo;s status, reason or words adds a line to its
          public history, kept by the database. A promise is never deleted: if one is dropped, mark
          it <strong>Changed</strong> and say why.
        </p>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/admin/promises/new">Add a promise</ButtonLink>
          <ButtonLink href="/admin/promises/past" variant="secondary">
            Past government promises
          </ButtonLink>
        </div>
      </header>
      {promises.length === 0 ? (
        <EmptyState title="No promises yet">Add the first one.</EmptyState>
      ) : (
        <ul className="flex flex-col divide-y-2 divide-rule-soft border-y-2 border-rule-soft">
          {promises.map((p) => (
            <li key={p.id} className="flex flex-col gap-1 py-3">
              <p className="font-bold">
                <NextLink href={`/admin/promises/${p.id}`} className={LINK_CLASSES}>
                  {p.title}
                </NextLink>{" "}
                {p.isSample ? <SampleTag /> : null}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-muted">
                <PromiseStatusBadge status={p.status} />
                <span>{promisePlace(p)}</span>
                {p.project ? <span>Project: {p.project.name}</span> : null}
                <span>changed {formatDateTime(p.updatedAt)}</span>
              </div>
              {p.status === "changed" && p.reason ? (
                <p className="text-sm">Why: {p.reason}</p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm text-ink-muted">
        The public record of past government promises is at{" "}
        <Link href={PAST_PROMISES_PATH}>{PAST_PROMISES_PATH}</Link>.
      </p>
      <Banner
        variant="info"
        title="Statuses are set by hand, from what has really happened. The manifesto's promises started as Not started."
      />
    </main>
  );
}
