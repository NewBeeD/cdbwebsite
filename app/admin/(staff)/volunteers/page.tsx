import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Card, EmptyState, Tag } from "@/components/ui";
import { requireStaff } from "@/lib/auth/staff";
import { formatDateTime } from "@/lib/dates";
import { SKILL_SHORT } from "@/lib/get-involved";
import { getVolunteers, type VolunteerRow } from "@/lib/get-involved.server";
import { VILLAGE_LABELS } from "@/lib/places";
import { ActionButton, DeleteForm } from "../_components/form-bits";
import { Notice } from "../_components/notice";
import { deleteVolunteer, markContacted } from "./actions";

export const metadata: Metadata = { title: "Volunteers" };

/**
 * Volunteer sign-ups. PRIVATE: the admin only, never public. Not yet contacted first.
 */
export default async function VolunteersPage({ searchParams }: PageProps<"/admin/volunteers">) {
  await requireStaff("volunteers");
  const [rows, params] = await Promise.all([getVolunteers(), searchParams]);
  const waiting = rows.filter((r) => !r.contactedAt);
  const contacted = rows.filter((r) => r.contactedAt);

  return (
    <main className="flex flex-col gap-8">
      <Notice code={params.notice} />
      <header>
        <h1 className="text-3xl font-bold">Volunteers</h1>
        <p className="mt-1 max-w-[65ch] text-ink-muted">
          People who signed up on the website to volunteer. Private: only the admin sees this list.
          Never share it, post it or screenshot it. Thank someone by name on a project page only
          with their recorded permission.
        </p>
      </header>

      <Section title={`Waiting for a call (${waiting.length})`} id="waiting" rows={waiting}>
        <EmptyState title="Everyone has been contacted.">
          New sign-ups from the website show here.
        </EmptyState>
      </Section>
      <Section title={`Contacted (${contacted.length})`} id="contacted" rows={contacted}>
        <p className="text-ink-muted">None yet.</p>
      </Section>
    </main>
  );
}

function Section({
  title,
  id,
  rows,
  children,
}: {
  title: string;
  id: string;
  rows: readonly VolunteerRow[];
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={`${id}-heading`} className="flex flex-col gap-3">
      <h2 id={`${id}-heading`} className="text-2xl font-bold">
        {title}
      </h2>
      {rows.length ? (
        <ol className="flex flex-col gap-4">
          {rows.map((r) => (
            <li key={r.id} id={`volunteer-${r.id}`} className="scroll-mt-4">
              <VolunteerCard r={r} />
            </li>
          ))}
        </ol>
      ) : (
        children
      )}
    </section>
  );
}

function VolunteerCard({ r }: { r: VolunteerRow }) {
  return (
    <Card as="article" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-xl font-bold">{r.name}</h3>
        <span className="text-sm text-ink-muted">
          Signed up <time dateTime={r.createdAt.toISOString()}>{formatDateTime(r.createdAt)}</time>
        </span>
      </div>
      <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[auto_1fr]">
        {r.phone ? (
          <>
            <dt className="font-semibold">Phone</dt>
            <dd>{r.phone}</dd>
          </>
        ) : null}
        {r.email ? (
          <>
            <dt className="font-semibold">Email</dt>
            <dd>{r.email}</dd>
          </>
        ) : null}
        <dt className="font-semibold">Lives in</dt>
        <dd>{r.village ? VILLAGE_LABELS[r.village] : "Not given"}</dd>
        <dt className="font-semibold">Can help with</dt>
        <dd className="flex flex-wrap gap-2">
          {r.skills.map((s) => (
            <Tag key={s}>{SKILL_SHORT[s]}</Tag>
          ))}
          {r.otherSkills ? <span>{r.otherSkills}</span> : null}
          {!r.skills.length && !r.otherSkills ? "Not said" : null}
        </dd>
        {r.availability ? (
          <>
            <dt className="font-semibold">Free</dt>
            <dd>{r.availability}</dd>
          </>
        ) : null}
        {r.project ? (
          <>
            <dt className="font-semibold">Project</dt>
            <dd>{r.project.name}</dd>
          </>
        ) : null}
        {r.note ? (
          <>
            <dt className="font-semibold">Note</dt>
            <dd className="whitespace-pre-line">{r.note}</dd>
          </>
        ) : null}
      </dl>
      <details>
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-action">
          What they agreed to
        </summary>
        <p className="text-sm text-ink-muted">
          &ldquo;{r.consentText}&rdquo; ({formatDateTime(r.consentedAt)})
        </p>
      </details>
      {r.contactedAt ? (
        <p className="text-sm text-ink-muted">
          Contacted by {r.contactedBy}, {formatDateTime(r.contactedAt)}
        </p>
      ) : (
        <ActionButton
          action={markContacted}
          hidden={{ volunteerId: r.id, returnTo: "/admin/volunteers" }}
          variant="primary"
        >
          We got in touch with them
        </ActionButton>
      )}
      <DeleteForm
        action={deleteVolunteer}
        hidden={{ volunteerId: r.id, returnTo: "/admin/volunteers" }}
        what="this sign-up"
        warning="For someone who asked to be taken off the list. It can't be undone."
      />
    </Card>
  );
}
