import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Banner, Card, Link, SampleTag } from "@/components/ui";
import { requireStaff } from "@/lib/auth/staff";
import { getDb } from "@/lib/db";
import { formatDateTime } from "@/lib/dates";
import { getIssueAdmin } from "@/lib/get-involved.server";
import { issueHref, ISSUE_KIND_SHORT } from "@/lib/issues";
import { VILLAGE_LABELS } from "@/lib/places";
import { ActionButton, DeleteForm } from "../../_components/form-bits";
import { Notice } from "../../_components/notice";
import { deleteIssue, removeIssuePhoto } from "../actions";
import { IssueForm } from "../issue-form";

export const metadata: Metadata = { title: "Problem reported" };

/** One report: who sent it (private), its photo, and the form to publish it and keep its status. */
export default async function IssueAdminPage({
  params,
  searchParams,
}: PageProps<"/admin/issues/[number]">) {
  await requireStaff("issues");
  const [{ number }, query] = await Promise.all([params, searchParams]);
  const issue = await getIssueAdmin(Number(number));
  if (!issue) notFound();
  const projects = await getDb().project.findMany({
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
  const back = `/admin/issues/${issue.number}`;

  return (
    <main className="flex flex-col gap-8">
      <Notice code={query.notice} />
      <p>
        <Link href="/admin/issues">Back to the problems reported</Link>
      </p>
      <header>
        <h1 className="text-3xl font-bold">
          #{issue.number} {ISSUE_KIND_SHORT[issue.kind]}, {VILLAGE_LABELS[issue.village]}
          {issue.isSample ? <SampleTag className="ms-2 align-middle" /> : null}
        </h1>
        <p className="mt-1 text-ink-muted">
          Reported {formatDateTime(issue.reportedAt)}
          {issue.published ? (
            <>
              {" "}
              · <Link href={issueHref(issue.number)}>See it on the public list</Link>
            </>
          ) : (
            " · not public yet"
          )}
        </p>
      </header>

      <Card as="section" aria-labelledby="who-heading" className="flex flex-col gap-2">
        <h2 id="who-heading" className="text-xl font-bold">
          Who reported it (private)
        </h2>
        {issue.fromPublic ? (
          <p>
            {issue.reporterName ?? "No name given"}
            {issue.reporterContact ? `: ${issue.reporterContact}` : ", no contact given"}
          </p>
        ) : (
          <p>Entered by staff{issue.reporterName ? ` for ${issue.reporterName}` : ""}.</p>
        )}
        <p className="text-sm text-ink-muted">
          Never put this on the website. Get in touch only about this report.
        </p>
      </Card>

      {issue.photoPath ? (
        <section aria-labelledby="photo-heading" className="flex flex-col gap-3">
          <h2 id="photo-heading" className="text-xl font-bold">
            The photo
          </h2>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/admin/issues/${issue.number}/photo`}
            alt={`Photo sent with report ${issue.number}`}
            className="max-h-96 w-auto max-w-full self-start rounded-sm border-2 border-rule-soft"
          />
          <p className="max-w-[65ch] text-sm text-ink-muted">
            Location data was removed when it arrived. It shows in public only once you tick it
            below. If it shows someone&rsquo;s face, a number plate or a home, remove it.
          </p>
          <ActionButton
            action={removeIssuePhoto}
            hidden={{ issueNumber: String(issue.number), returnTo: back }}
          >
            Remove the photo for good
          </ActionButton>
        </section>
      ) : null}

      <section aria-labelledby="edit-heading" className="flex flex-col gap-3">
        <h2 id="edit-heading" className="text-xl font-bold">
          What the public sees
        </h2>
        {!issue.published ? (
          <Banner variant="info" title="Not public yet.">
            Check the words first: take out any person&rsquo;s name, phone number or home address.
          </Banner>
        ) : null}
        <IssueForm issue={issue} projects={projects} />
      </section>

      <DeleteForm
        action={deleteIssue}
        hidden={{ issueNumber: String(issue.number), returnTo: back }}
        what="this report"
        warning="For spam, a repeat of another report, or someone who asked to be forgotten. Its photo goes too. It can't be undone."
      />
    </main>
  );
}
