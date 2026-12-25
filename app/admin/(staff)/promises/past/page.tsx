import type { Metadata } from "next";
import NextLink from "next/link";
import {
  Banner,
  Breadcrumbs,
  ButtonLink,
  EmptyState,
  Link,
  LINK_CLASSES,
  SampleTag,
} from "@/components/ui";
import { requireStaff } from "@/lib/auth/staff";
import { dbDay, formatDate } from "@/lib/dates";
import { PAST_PROMISES_PATH } from "@/lib/promises";
import { listPastPromisesAdmin } from "@/lib/promises.server";

export const metadata: Metadata = { title: "Past government promises" };

/** The optional record of past government promises. Admin or editor. */
export default async function PastPromisesAdminPage({
  searchParams,
}: PageProps<"/admin/promises/past">) {
  await requireStaff("promises");
  const [entries, params] = await Promise.all([listPastPromisesAdmin(), searchParams]);
  return (
    <main className="flex flex-col gap-6">
      <Breadcrumbs
        items={[
          { href: "/admin/promises", label: "Promises" },
          { label: "Past government promises" },
        ]}
      />
      {params.saved ? <Banner variant="success" title="Added. The record shows it now." /> : null}
      {params.deleted ? <Banner variant="success" title="Deleted from the record." /> : null}
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">Past government promises</h1>
        <p className="max-w-[65ch] text-ink-muted">
          The public <Link href={PAST_PROMISES_PATH}>record</Link>: promises made to the
          constituency in the past. Only add one with a source (a news link, a budget document or a
          public statement) and its date: the database refuses an entry without. No opinions, just
          the record. No attacks on anyone.
        </p>
        <ButtonLink href="/admin/promises/past/new" className="self-start">
          Add to the record
        </ButtonLink>
      </header>
      {entries.length === 0 ? (
        <EmptyState title="Nothing in the record yet">
          This record is optional. Add an entry only when you have its source.
        </EmptyState>
      ) : (
        <ul className="flex flex-col divide-y-2 divide-rule-soft border-y-2 border-rule-soft">
          {entries.map((e) => (
            <li key={e.id} className="flex flex-col gap-1 py-3">
              <p className="font-bold">
                <NextLink href={`/admin/promises/past/${e.id}`} className={LINK_CLASSES}>
                  {e.title}
                </NextLink>{" "}
                {e.isSample ? <SampleTag /> : null}
              </p>
              <p className="text-sm text-ink-muted">
                {formatDate(dbDay(e.saidOn))} · {e.saidBy} · {e.sourceLabel}
              </p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
