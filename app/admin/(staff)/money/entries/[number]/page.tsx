import type { Metadata } from "next";
import NextLink from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import {
  Banner,
  Breadcrumbs,
  ButtonLink,
  Card,
  LINK_CLASSES,
  MoneyAmount,
  Tag,
} from "@/components/ui";
import { ClockIcon, CompletedIcon, WarningIcon } from "@/components/ui/icons";
import { canApproveEntry, canEnterMoney } from "@/lib/auth/roles";
import { requireStaff } from "@/lib/auth/staff";
import { dbDay, formatDate, formatDateTime } from "@/lib/dates";
import { formatEcCents } from "@/lib/money";
import { approvalBlockers, canCorrect, getEntry } from "@/lib/money-admin.server";
import { CATEGORY_LABELS, CURRENCY_LABELS, METHOD_LABELS, type Currency } from "@/lib/money-entry";
import {
  ApproveEntryForm,
  ApproveReceiptButton,
  UploadReceiptForm,
} from "../../_components/entry-actions";
import { bucketLabel, EntryStatus } from "../../_components/entry-bits";

export const metadata: Metadata = { title: "Money entry" };

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 border-b border-rule-soft py-2 sm:grid-cols-[12rem_1fr]">
      <dt className="font-semibold">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function payeeText(e: {
  payeeKind: string | null;
  payeeName: string | null;
  workersCount: number | null;
  workDays: { toString(): string } | null;
}): string {
  if (e.payeeKind === "workers") {
    const days = e.workDays ? `, ${e.workDays.toString()} days` : "";
    return `Labour: ${e.workersCount} worker${e.workersCount === 1 ? "" : "s"}${days} (never named)`;
  }
  if (e.payeeKind === "individual") return `${e.payeeName} (one person: name kept private)`;
  return e.payeeName ?? "Not recorded";
}

export default async function EntryPage({
  params,
  searchParams,
}: PageProps<"/admin/money/entries/[number]">) {
  const staff = await requireStaff("money");
  const [{ number: raw }, query] = await Promise.all([params, searchParams]);
  const number = Number(raw);
  if (!Number.isSafeInteger(number) || number < 1) notFound();
  const entry = await getEntry(number);
  if (!entry) notFound();

  const blockers = approvalBlockers(staff, entry);
  const enters = canEnterMoney(staff.roles);
  const original = entry.originalCurrency as Currency;
  const isForeign = original !== "XCD";

  return (
    <main className="flex flex-col gap-8">
      <Breadcrumbs
        items={[
          { href: "/admin/money", label: "Money" },
          { href: `/admin/money/entries/${number}`, label: `Entry #${number}` },
        ]}
      />

      {query.saved ? (
        <Banner variant="success" title={`Entry #${number} saved. It is waiting for approval.`}>
          {entry.receipts.some((r) => !r.redacted)
            ? "Next: redact the receipt, so a second person can check it and approve the entry."
            : "A second person approves it before it appears on the public page."}
        </Banner>
      ) : null}
      {query.approved ? (
        <Banner variant="success" title={`Entry #${number} approved.`}>
          It is on the public Every Dollar page now
          {entry.receipts.some((r) => r.redacted) ? ", with its redacted receipt" : ""}.
        </Banner>
      ) : null}
      {query.receipt ? (
        <Banner variant="success" title="Receipt approved.">
          Its redacted copy is public now. The original stays private.
        </Banner>
      ) : null}
      {query.redacted ? (
        <Banner variant="success" title="Redacted copy saved.">
          It stays private until the entry is approved. The original is never public.
        </Banner>
      ) : null}

      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">
          Entry #{number}: {entry.direction === "in" ? "money in" : "money out"}
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <EntryStatus status={entry.status} />
          {entry.isEstimate ? <Tag>Estimated value</Tag> : null}
          {entry.isSample ? <Tag>SAMPLE</Tag> : null}
        </div>
        {entry.correctionOf ? (
          <p>
            This corrects{" "}
            <NextLink href={`/admin/money/entries/${entry.correctionOf.number}`}>
              entry #{entry.correctionOf.number}
            </NextLink>
            .
          </p>
        ) : null}
      </header>

      <Card as="section" aria-labelledby="details-heading">
        <h2 id="details-heading" className="sr-only">
          Details
        </h2>
        <dl>
          <Row label="Amount">
            <MoneyAmount cents={entry.amountCents} />
            {isForeign ? (
              <span className="block text-sm text-ink-muted">
                {CURRENCY_LABELS[original]}: {(entry.originalAmountMinor / 100).toFixed(2)} at{" "}
                {entry.fxRate.toString()} EC$ each
              </span>
            ) : null}
          </Row>
          {entry.feesCents ? <Row label="Fees">{formatEcCents(entry.feesCents)}</Row> : null}
          <Row label="Date">{formatDate(dbDay(entry.occurredOn))}</Row>
          <Row label="Books">{bucketLabel(entry.bucket)}</Row>
          <Row label="Project">
            {entry.project ? (
              <NextLink href={`/projects/${entry.project.slug}`}>{entry.project.name}</NextLink>
            ) : (
              "None"
            )}
          </Row>
          <Row label="How">{METHOD_LABELS[entry.method]}</Row>
          {entry.category ? <Row label="Spent on">{CATEGORY_LABELS[entry.category]}</Row> : null}
          <Row label="What for">{entry.description}</Row>
          {entry.direction === "in" ? (
            <Row label="Donor">
              {entry.donor
                ? `${entry.donor.name} (${entry.donor.location}; private record)`
                : "Anonymous donor"}
            </Row>
          ) : (
            <Row label="Paid to">{payeeText(entry)}</Row>
          )}
          <Row label="Entered by">
            {entry.createdBy.displayName}, {formatDateTime(entry.createdAt)}
          </Row>
          <Row label="Approved by">
            {entry.approvedBy && entry.approvedAt
              ? `${entry.approvedBy.displayName}, ${formatDateTime(entry.approvedAt)}`
              : "Not yet"}
          </Row>
        </dl>
      </Card>

      {entry.corrections.length ? (
        <section aria-labelledby="corrections-heading" className="flex flex-col gap-2">
          <h2 id="corrections-heading" className="text-2xl font-bold">
            Corrections
          </h2>
          <ul className="flex flex-col gap-1">
            {entry.corrections.map((c) => (
              <li key={c.id}>
                <NextLink href={`/admin/money/entries/${c.number}`}>Entry #{c.number}</NextLink>:{" "}
                {formatEcCents(c.amountCents)} ({c.status === "approved" ? "approved" : "waiting"}).{" "}
                {c.description}
              </li>
            ))}
          </ul>
          <p>
            With every correction: <strong>{formatEcCents(entry.totalCents)}</strong>
            {entry.totalCents !== entry.approvedTotalCents
              ? ` (${formatEcCents(entry.approvedTotalCents)} approved so far)`
              : ""}
            .
          </p>
        </section>
      ) : null}

      <section aria-labelledby="receipts-heading" className="flex flex-col gap-4">
        <h2 id="receipts-heading" className="text-2xl font-bold">
          Receipts
        </h2>
        {entry.receipts.length === 0 ? (
          <p className="text-ink-muted">
            No receipt yet.{" "}
            {entry.direction === "out" ? "Every expense should have one behind it." : ""}
          </p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {entry.receipts.map(({ original: o, redacted: r }, i) => (
              <Card as="li" key={o.id} className="flex flex-col gap-3">
                <h3 className="font-bold">Receipt {i + 1}</h3>
                {r ? (
                  <>
                    {/* A staff-only view of the private file. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/admin/files/${r.id}`}
                      alt={`Redacted copy of receipt ${i + 1} for entry #${number}`}
                      className="max-h-96 w-full rounded-sm border-2 border-rule-soft object-contain"
                      loading="lazy"
                    />
                    <p>
                      {r.approvedById ? (
                        <>
                          <CompletedIcon size={16} className="mr-1 inline-block align-[-0.15em]" />
                          Redacted copy is public
                        </>
                      ) : (
                        <>
                          <ClockIcon size={16} className="mr-1 inline-block align-[-0.15em]" />
                          Redacted by {r.uploadedBy.displayName}. Private until approved.
                        </>
                      )}
                    </p>
                    {!r.approvedById &&
                    entry.status === "approved" &&
                    r.uploadedById !== staff.id &&
                    canApproveEntry(staff, entry) ? (
                      <ApproveReceiptButton documentId={r.id} />
                    ) : null}
                  </>
                ) : (
                  <p>
                    <WarningIcon size={16} className="mr-1 inline-block align-[-0.15em]" />
                    <strong>Needs redacting</strong> before the entry can be approved.
                  </p>
                )}
                <p className="text-sm">
                  <NextLink
                    href={`/admin/files/${o.id}`}
                    className={`${LINK_CLASSES} inline-flex min-h-11 items-center`}
                  >
                    See the original (private, staff only)
                  </NextLink>
                </p>
                {enters && !r?.approvedById ? (
                  <ButtonLink
                    href={`/admin/money/receipts/${o.id}/redact`}
                    variant={r ? "secondary" : "primary"}
                    size="sm"
                    className="self-start"
                  >
                    {r ? "Redo the redaction" : "Redact this receipt"}
                  </ButtonLink>
                ) : null}
              </Card>
            ))}
          </ul>
        )}
        {enters ? <UploadReceiptForm entryId={entry.id} /> : null}
      </section>

      <section aria-labelledby="approve-heading" className="flex flex-col gap-3">
        <h2 id="approve-heading" className="text-2xl font-bold">
          Approval
        </h2>
        {entry.status === "approved" ? (
          <p>
            Approved. It shows on the public{" "}
            <NextLink href={`/every-dollar#entry-${number}`}>Every Dollar</NextLink> page.
          </p>
        ) : blockers.length ? (
          <ul className="flex flex-col gap-1" data-testid="approval-blockers">
            {blockers.map((b) => (
              <li key={b}>
                <span aria-hidden="true">✋ </span>
                {b}
              </li>
            ))}
          </ul>
        ) : (
          <>
            <p className="max-w-[65ch]">
              Check the amount, the date, the books and the receipt against each other. If the
              redaction misses anything private, ask the treasurer to redo it before approving.
            </p>
            <ApproveEntryForm entryId={entry.id} number={number} />
          </>
        )}
      </section>

      {canCorrect(staff.roles, entry) ? (
        <section aria-labelledby="correct-heading" className="flex flex-col gap-3">
          <h2 id="correct-heading" className="text-2xl font-bold">
            Found a mistake?
          </h2>
          <p className="max-w-[65ch]">
            Entries are never edited. Add a correction: a new entry linked to this one. Both show on
            the public page.
          </p>
          <ButtonLink
            href={`/admin/money/entries/${number}/correct`}
            variant="secondary"
            className="self-start"
          >
            Correct this entry
          </ButtonLink>
        </section>
      ) : entry.correctionOf && enters ? (
        <p>
          To fix this correction, correct{" "}
          <NextLink href={`/admin/money/entries/${entry.correctionOf.number}/correct`}>
            entry #{entry.correctionOf.number}
          </NextLink>{" "}
          again.
        </p>
      ) : null}
    </main>
  );
}
