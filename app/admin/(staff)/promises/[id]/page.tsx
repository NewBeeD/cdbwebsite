import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Banner, Breadcrumbs, Link, SampleTag } from "@/components/ui";
import { PLANS } from "@/content/manifesto";
import { requireStaff } from "@/lib/auth/staff";
import { isUuid } from "@/lib/content-admin";
import { formatDateTime } from "@/lib/dates";
import { historyLines, PROMISES_PATH } from "@/lib/promises";
import { getPromiseAdmin, promiseProjectOptions, staffNames } from "@/lib/promises.server";
import { PromiseForm } from "../promise-form";

export const metadata: Metadata = { title: "Promise" };

export default async function PromiseAdminPage({
  params,
  searchParams,
}: PageProps<"/admin/promises/[id]">) {
  await requireStaff("promises");
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [promise, projects, query] = await Promise.all([
    getPromiseAdmin(id),
    promiseProjectOptions(),
    searchParams,
  ]);
  if (!promise) notFound();
  const names = await staffNames(
    promise.changes.flatMap((c) => (c.changedById ? [c.changedById] : [])),
  );
  // The public sees the same history, with dates but never staff names.
  const history = historyLines(promise.changes);
  const by = new Map(
    promise.changes.map((c) => [
      c.changedAt.toISOString(),
      c.changedById ? (names.get(c.changedById) ?? "a former staff login") : "the system",
    ]),
  );

  return (
    <main className="flex flex-col gap-6">
      <Breadcrumbs
        items={[{ href: "/admin/promises", label: "Promises" }, { label: promise.title }]}
      />
      {query.added ? (
        <Banner variant="success" title="Added. The promise tracker shows it now." />
      ) : null}
      <header>
        <h1 className="text-3xl font-bold">
          {promise.title} {promise.isSample ? <SampleTag /> : null}
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Changed {formatDateTime(promise.updatedAt)} ·{" "}
          <Link href={`${PROMISES_PATH}#promise-${promise.slug}`}>See it on the tracker</Link>
        </p>
      </header>
      <PromiseForm
        initial={promise}
        plans={PLANS.map((p) => ({ slug: p.slug, title: p.title }))}
        projects={projects}
      />
      <section aria-labelledby="history-heading" className="flex flex-col gap-2">
        <h2 id="history-heading" className="text-2xl font-bold">
          History
        </h2>
        <p className="text-sm text-ink-muted">
          Written by the database, and shown in public without the names. It can&rsquo;t be changed
          or deleted.
        </p>
        <ol className="flex flex-col divide-y-2 divide-rule-soft border-y-2 border-rule-soft">
          {history.map((h) => (
            <li key={h.at.toISOString()} className="py-3">
              <p className="text-sm font-semibold">
                {formatDateTime(h.at)} · by {by.get(h.at.toISOString())}
              </p>
              {h.lines.map((line, i) => (
                <p key={i} className="max-w-[65ch] text-pretty">
                  {line}
                </p>
              ))}
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
