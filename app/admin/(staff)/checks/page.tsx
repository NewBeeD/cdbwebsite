import type { Metadata } from "next";
import { Banner, Card, EmptyState, Tag } from "@/components/ui";
import { requireStaff } from "@/lib/auth/staff";
import { formatDateTime } from "@/lib/dates";
import { OUTCOME_LABELS, villageHeading } from "@/lib/emergency";
import { getCheckRequests, type CheckRequestRow } from "@/lib/emergency.server";
import { DeleteForm } from "../_components/form-bits";
import { deleteCheckRequest } from "./actions";
import { OutcomeForm } from "./outcome-form";

export const metadata: Metadata = { title: "Check on someone" };

/**
 * "Check on someone" requests from the emergency page. PRIVATE: the admin and volunteers
 * only, never public. Waiting ones (and "not reached yet") first, oldest first.
 */
export default async function ChecksPage({ searchParams }: PageProps<"/admin/checks">) {
  const staff = await requireStaff("checks");
  const [{ waiting, answered }, params] = await Promise.all([getCheckRequests(), searchParams]);
  const isAdmin = staff.roles.includes("admin");

  const card = (r: CheckRequestRow) => (
    <li key={r.id}>
      <Card as="article" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-xl font-bold">{r.personName}</h3>
          <span className="text-sm text-ink-muted">
            Asked <time dateTime={r.createdAt.toISOString()}>{formatDateTime(r.createdAt)}</time>
          </span>
        </div>
        <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[auto_1fr]">
          <dt className="font-semibold">Village</dt>
          <dd>{villageHeading(r.village)}</dd>
          <dt className="font-semibold">Where</dt>
          <dd>{r.whereabouts}</dd>
          {r.personPhone ? (
            <>
              <dt className="font-semibold">Their phone</dt>
              <dd>{r.personPhone}</dd>
            </>
          ) : null}
          {r.note ? (
            <>
              <dt className="font-semibold">Good to know</dt>
              <dd className="whitespace-pre-line">{r.note}</dd>
            </>
          ) : null}
          <dt className="font-semibold">Asked by</dt>
          <dd>
            {r.requesterName}
            {r.relationship ? ` (${r.relationship})` : ""}: {r.requesterContact}
          </dd>
        </dl>
        {r.outcome ? (
          <p className="flex flex-wrap items-center gap-2">
            <Tag>{OUTCOME_LABELS[r.outcome]}</Tag>
            <span className="text-sm text-ink-muted">
              by {r.checkedBy}
              {r.checkedAt ? `, ${formatDateTime(r.checkedAt)}` : ""}
            </span>
          </p>
        ) : (
          <p>
            <Tag>Waiting for a check</Tag>
          </p>
        )}
        {r.outcomeNote ? <p className="whitespace-pre-line">{r.outcomeNote}</p> : null}
        <OutcomeForm id={r.id} outcome={r.outcome} outcomeNote={r.outcomeNote} />
        {isAdmin ? (
          <DeleteForm
            action={deleteCheckRequest}
            hidden={{ requestId: r.id }}
            what="this request"
            warning="For a request to be forgotten, or once the emergency is over. It can't be undone."
          />
        ) : null}
      </Card>
    </li>
  );

  return (
    <main className="flex flex-col gap-8">
      {params.deleted ? <Banner variant="success" title="Request deleted." /> : null}
      <header>
        <h1 className="text-3xl font-bold">Check on someone</h1>
        <p className="mt-1 max-w-[65ch] text-ink-muted">
          Families asking for a check on a relative, sent from the emergency page. Private: only the
          admin and volunteers see this list. Never share it, post it or screenshot it.
        </p>
      </header>

      <section aria-labelledby="waiting-heading" className="flex flex-col gap-3">
        <h2 id="waiting-heading" className="text-2xl font-bold">
          Waiting ({waiting.length})
        </h2>
        {waiting.length ? (
          <ol className="flex flex-col gap-4">{waiting.map(card)}</ol>
        ) : (
          <EmptyState title="Nobody is waiting for a check.">
            New requests from the emergency page show here.
          </EmptyState>
        )}
      </section>

      <section aria-labelledby="answered-heading" className="flex flex-col gap-3">
        <h2 id="answered-heading" className="text-2xl font-bold">
          Checked ({answered.length})
        </h2>
        {answered.length ? (
          <ol className="flex flex-col gap-4">{answered.map(card)}</ol>
        ) : (
          <p className="text-ink-muted">None yet.</p>
        )}
      </section>
    </main>
  );
}
