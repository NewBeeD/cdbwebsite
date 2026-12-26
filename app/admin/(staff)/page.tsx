import type { Metadata } from "next";
import NextLink from "next/link";
import {
  Banner,
  ButtonLink,
  Card,
  EmptyState,
  MoneyAmount,
  Table,
  type TableColumn,
} from "@/components/ui";
import { formatShortDate } from "@/lib/dates";
import { getPendingWork, type PendingEntry } from "@/lib/admin/pending";
import { canAccess, describeRoles, isSection, SECTIONS, sectionsFor } from "@/lib/auth/roles";
import { requireStaff } from "@/lib/auth/staff";
import { countWaitingChecks } from "@/lib/emergency.server";
import { countGetInvolvedWaiting } from "@/lib/get-involved.server";

export const metadata: Metadata = { title: "Dashboard" };

const BUCKET_LABEL = { campaign: "Campaign", fund: "Fund", restricted: "Restricted" } as const;

const entryColumns: readonly TableColumn<PendingEntry>[] = [
  { key: "number", header: "Entry", render: (e) => `#${e.number}` },
  { key: "date", header: "Date", render: (e) => formatShortDate(e.occurredOn) },
  { key: "bucket", header: "Books", render: (e) => BUCKET_LABEL[e.bucket] },
  {
    key: "what",
    header: "What",
    render: (e) => (
      <>
        {e.direction === "in" ? "In: " : "Out: "}
        {e.description}
        <span className="block text-sm text-ink-muted">Entered by {e.createdBy}</span>
      </>
    ),
  },
  {
    key: "amount",
    header: "Amount",
    numeric: true,
    render: (e) => <MoneyAmount cents={e.amountCents} />,
  },
];

export default async function DashboardPage({ searchParams }: PageProps<"/admin">) {
  const staff = await requireStaff("dashboard");
  const seesGetInvolved = canAccess(staff.roles, "issues") || canAccess(staff.roles, "volunteers");
  const [work, params, checks, involved] = await Promise.all([
    getPendingWork(staff),
    searchParams,
    canAccess(staff.roles, "checks") ? countWaitingChecks() : Promise.resolve(0),
    seesGetInvolved ? countGetInvolvedWaiting() : Promise.resolve(null),
  ]);
  const newVolunteers = canAccess(staff.roles, "volunteers") ? (involved?.volunteers ?? 0) : 0;
  const newIdeas = canAccess(staff.roles, "ideas") ? (involved?.ideas ?? 0) : 0;
  const newIssues = canAccess(staff.roles, "issues") ? (involved?.issues ?? 0) : 0;

  const denied = Array.isArray(params.denied) ? params.denied[0] : params.denied;
  const deniedSection = isSection(denied) ? SECTIONS[denied] : null;
  const sections = sectionsFor(staff.roles).filter((s) => s !== "dashboard");
  const firstName = staff.displayName.split(" ")[0];

  const nothingWaiting =
    work.entriesTotal === 0 &&
    !work.receipts &&
    !work.events &&
    work.ownWaiting === 0 &&
    checks === 0 &&
    newVolunteers + newIdeas + newIssues === 0;

  return (
    <main className="flex flex-col gap-8">
      {deniedSection ? (
        <Banner variant="warning" title={`${deniedSection.label} isn't part of your role.`}>
          Your roles: {describeRoles(staff.roles)}. If you need it, ask the admin.
        </Banner>
      ) : null}

      <header>
        <h1 className="text-3xl font-bold">
          <span lang="gcf">Bonjou</span>, {firstName}
        </h1>
        <p className="mt-1 text-ink-muted">
          Good day. Your roles: <strong className="text-ink">{describeRoles(staff.roles)}</strong>
          {staff.aal === "aal2" ? ". Signed in with two-factor." : "."}
        </p>
      </header>

      <section aria-labelledby="waiting-heading" className="flex flex-col gap-4">
        <h2 id="waiting-heading" className="text-2xl font-bold">
          Waiting for you
        </h2>

        {nothingWaiting ? (
          <EmptyState title="Nothing is waiting for you.">
            New money entries, receipts and submitted events that need your sign-off will show here.
          </EmptyState>
        ) : null}

        {checks > 0 ? (
          <p className="font-semibold">
            <NextLink href="/admin/checks">
              {checks === 1
                ? "1 “Check on someone” request"
                : `${checks} “Check on someone” requests`}
            </NextLink>{" "}
            waiting for a volunteer.
          </p>
        ) : null}

        {newIssues > 0 ? (
          <p>
            <NextLink href="/admin/issues">
              {newIssues === 1 ? "1 reported problem" : `${newIssues} reported problems`}
            </NextLink>{" "}
            to read before {newIssues === 1 ? "it goes" : "they go"} on the Issues list.
          </p>
        ) : null}

        {newIdeas > 0 ? (
          <p>
            <NextLink href="/admin/ideas">
              {newIdeas === 1 ? "1 new idea" : `${newIdeas} new ideas`}
            </NextLink>{" "}
            in the ideas box.
          </p>
        ) : null}

        {newVolunteers > 0 ? (
          <p>
            <NextLink href="/admin/volunteers">
              {newVolunteers === 1 ? "1 volunteer" : `${newVolunteers} volunteers`}
            </NextLink>{" "}
            waiting for someone to get in touch.
          </p>
        ) : null}

        {work.entriesTotal > 0 ? (
          <div className="flex flex-col gap-3">
            <Table
              caption={`Money entries to approve (${work.entriesTotal})`}
              columns={entryColumns}
              rows={work.entries}
              rowKey={(e) => e.id}
            />
            {work.entriesTotal > work.entries.length ? (
              <p className="text-sm text-ink-muted">
                Showing the oldest {work.entries.length} of {work.entriesTotal}.
              </p>
            ) : null}
            <ButtonLink href="/admin/money" className="self-start">
              Go to approvals
            </ButtonLink>
          </div>
        ) : null}

        {work.ownWaiting > 0 ? (
          <p>
            {work.ownWaiting === 1
              ? "1 entry you made is waiting for someone else to approve it."
              : `${work.ownWaiting} entries you made are waiting for someone else to approve them.`}{" "}
            Nobody approves their own entry.
          </p>
        ) : null}

        {work.receipts ? (
          <p>
            <NextLink href="/admin/money">
              {work.receipts === 1 ? "1 redacted receipt" : `${work.receipts} redacted receipts`}
            </NextLink>{" "}
            waiting to be checked before it goes public.
          </p>
        ) : null}

        {work.events ? (
          <p>
            <NextLink href="/admin/content">
              {work.events === 1 ? "1 submitted event" : `${work.events} submitted events`}
            </NextLink>{" "}
            waiting for approval.
          </p>
        ) : null}
      </section>

      {sections.length ? (
        <section aria-labelledby="sections-heading" className="flex flex-col gap-4">
          <h2 id="sections-heading" className="text-2xl font-bold">
            Your sections
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {sections.map((section) => (
              <Card as="li" key={section}>
                <NextLink href={SECTIONS[section].href} className="text-lg font-bold">
                  {SECTIONS[section].label}
                </NextLink>
                <p className="mt-1 text-ink-muted">{SECTIONS[section].description}</p>
              </Card>
            ))}
          </ul>
        </section>
      ) : (
        <EmptyState title="You don't have a role yet.">
          Ask the admin to give you one. Until then there is nothing for you to do here.
        </EmptyState>
      )}
    </main>
  );
}
