import NextLink from "next/link";
import { LINK_CLASSES, MoneyAmount, Table, Tag, type TableColumn } from "@/components/ui";
import { ClockIcon, CompletedIcon, WarningIcon } from "@/components/ui/icons";
import { cx } from "@/lib/cx";
import { dbDay, formatDate } from "@/lib/dates";
import type { EntrySummary } from "@/lib/money-admin.server";
import { BUCKET_LABELS, type Bucket } from "@/lib/money-entry";

// Small pieces shared by the money pages. Status is always an icon and words, never colour.

export const SHORT_BUCKET: Record<Bucket, string> = {
  campaign: "Campaign",
  fund: "Fund",
  restricted: "Restricted",
};

export function bucketLabel(bucket: Bucket): string {
  return BUCKET_LABELS[bucket];
}

export function EntryStatus({ status }: { status: "pending" | "approved" }) {
  return status === "approved" ? (
    <Tag className="gap-1">
      <CompletedIcon size={14} className="shrink-0" />
      Approved
    </Tag>
  ) : (
    <Tag className="gap-1">
      <ClockIcon size={14} className="shrink-0" />
      Waiting for approval
    </Tag>
  );
}

export function ReceiptNote({ receipts }: { receipts: EntrySummary["receipts"] }) {
  if (receipts.originals === 0) return <span className="text-ink-muted">No receipt</span>;
  if (receipts.redacted < receipts.originals) {
    return (
      <span className="inline-flex items-center gap-1.5 font-semibold">
        <WarningIcon size={18} className="shrink-0" />
        Receipt needs redacting
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5">
      <CompletedIcon size={18} className="shrink-0" />
      Receipt redacted
    </span>
  );
}

const columns: readonly TableColumn<EntrySummary>[] = [
  {
    key: "number",
    header: "Entry",
    render: (e) => (
      <NextLink
        href={`/admin/money/entries/${e.number}`}
        className={cx(
          LINK_CLASSES,
          "inline-flex min-h-11 min-w-11 items-center justify-end font-semibold @min-[36rem]:justify-start",
        )}
      >
        <span className="sr-only">Open entry </span>#{e.number}
      </NextLink>
    ),
  },
  { key: "date", header: "Date", render: (e) => formatDate(dbDay(e.occurredOn)) },
  { key: "books", header: "Books", render: (e) => SHORT_BUCKET[e.bucket] },
  {
    key: "what",
    header: "What",
    wide: true,
    render: (e) => (
      <>
        {e.direction === "in" ? "In: " : "Out: "}
        {e.description}
        <span className="block text-sm text-ink-muted">
          {[
            e.correctsNumber ? `Corrects entry #${e.correctsNumber}` : null,
            e.projectName,
            `Entered by ${e.createdBy}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </>
    ),
  },
  { key: "receipt", header: "Receipt", render: (e) => <ReceiptNote receipts={e.receipts} /> },
  {
    key: "amount",
    header: "Amount (EC$)",
    numeric: true,
    render: (e) => <MoneyAmount cents={e.amountCents} />,
  },
];

export function EntryTable({
  caption,
  rows,
  empty,
}: {
  caption: string;
  rows: readonly EntrySummary[];
  empty?: string;
}) {
  return (
    <Table
      caption={caption}
      columns={columns}
      rows={rows}
      rowKey={(e) => e.id}
      empty={empty ? <p className="text-ink-muted">{empty}</p> : undefined}
    />
  );
}
