import { connection } from "next/server";
import type { ReactNode } from "react";
import { SectionUnavailable } from "@/components/home/Section";
import {
  buttonClasses,
  EmptyState,
  Link,
  LINK_CLASSES,
  MoneyAmount,
  SampleTag,
  ShareOnWhatsApp,
  Table,
  Tabs,
  Tag,
  type TableColumn,
} from "@/components/ui";
import { CompletedIcon, DownloadIcon, ExternalIcon, WarningIcon } from "@/components/ui/icons";
import { cx } from "@/lib/cx";
import { formatDate } from "@/lib/dates";
import {
  adminShare,
  approvalLabel,
  BUCKET_LABELS,
  CATEGORY_LABELS,
  correctionsByEntry,
  csvHref,
  everyDollarHref,
  formatMonth,
  giftOrigins,
  METHOD_LABELS,
  monthChecks,
  monthlyInOut,
  originalAmountLabel,
  parseMoneyView,
  payeeLabel,
  SCOPE_LABELS,
  SCOPE_TOTAL_LABELS,
  SCOPES,
  spendingByCategory,
  spendingByProject,
  summariseEntries,
  viewBuckets,
  type MoneyView,
  type PublicEntry,
} from "@/lib/every-dollar";
import { getLedger, type Ledger } from "@/lib/every-dollar.server";
import { formatEcCents } from "@/lib/money";
import { BUCKET_BOOKS } from "@/lib/projects";
import { absoluteUrl, FUND_HREF, SITE } from "@/lib/site";
import { MonthChart, ShareChart } from "./Charts";

// The live part of Every Dollar (plan, section 5): the books tabs, the summary, the charts,
// every approved entry in and out, the monthly bank checks and the CSV. Streams in after
// the page's header and "How to read this page" box.

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function EveryDollarLedger({ searchParams }: { searchParams: SearchParams }) {
  const view = parseMoneyView(await searchParams);
  await connection();
  let ledger: Ledger;
  try {
    ledger = await getLedger(view);
  } catch (error) {
    console.error("Every Dollar: could not load the ledger", error);
    return <SectionUnavailable what="money records" />;
  }

  // The Fund's books wear the Fund's own paint, so the two are never confused.
  const fund = !view.project && view.scope === "fund";
  return (
    <div data-brand={fund ? "fund" : undefined} className="text-ink">
      {view.project ? (
        <ProjectScope view={view} ledger={ledger} />
      ) : (
        <Tabs
          label="Which books"
          className="mb-6"
          items={SCOPES.map((scope) => ({
            href: everyDollarHref({ scope }),
            label: SCOPE_LABELS[scope],
            current: scope === view.scope,
          }))}
        />
      )}
      <Books view={view} ledger={ledger} />
    </div>
  );
}

function ProjectScope({ view, ledger }: { view: MoneyView; ledger: Ledger }) {
  const all = everyDollarHref({ scope: "campaign-and-gifts" });
  if (!ledger.project) {
    return (
      <EmptyState title="No such project" action={<Link href={all}>See every dollar</Link>}>
        There is no project at this link. It may have been renamed.
      </EmptyState>
    );
  }
  return (
    <div className="mb-6 rounded-md border-2 border-hull bg-ground-2 px-4 py-3">
      <p className="text-lg">
        Showing only the money for{" "}
        <Link href={`/projects/${view.project}`} prefetch={false}>
          {ledger.project.name}
        </Link>
        , kept in {BUCKET_BOOKS[ledger.project.bucket]}.
      </p>
      <Link href={all} className="mt-1 min-h-11 items-center">
        Show every entry
      </Link>
    </div>
  );
}

function Books({ view, ledger }: { view: MoneyView; ledger: Ledger }) {
  if (view.project && !ledger.project) return null;
  const { entries } = ledger;
  const summary = summariseEntries(entries);
  const sample = entries.some((e) => e.isSample) || ledger.checks.some((c) => c.isSample);
  const totalLabel = view.project
    ? `Every approved entry for ${ledger.project?.name}.`
    : SCOPE_TOTAL_LABELS[view.scope];

  if (entries.length === 0) {
    return (
      <EmptyState title="No approved money yet">
        {view.project
          ? "No money for this project has been approved yet."
          : `Nothing has been approved in ${view.scope === "fund" ? "the Fund's books" : "these books"} yet.`}{" "}
        Every entry shows here once a second person has checked and approved it.
      </EmptyState>
    );
  }

  const moneyIn = entries.filter((e) => e.direction === "in");
  const moneyOut = entries.filter((e) => e.direction === "out");
  const correctedBy = correctionsByEntry(entries);
  const share = adminShare(entries);

  return (
    <>
      {sample ? (
        <p className="mb-4 flex items-center gap-2 text-sm">
          <SampleTag /> Entries marked SAMPLE are test data, not real money.
        </p>
      ) : null}

      <Section id="summary" title="The totals" sub={totalLabel}>
        <div className="rounded-md border-2 border-ink bg-ground">
          <dl className="grid divide-y-2 divide-rule-soft sm:grid-cols-3 sm:divide-x-2 sm:divide-y-0">
            <Figure label="Raised" cents={summary.raisedCents} />
            <Figure
              label="Spent"
              cents={summary.spentCents}
              note={
                summary.feesCents > 0
                  ? `Includes ${formatEcCents(summary.feesCents)} in bank and payment fees`
                  : undefined
              }
            />
            <Figure label="Balance" cents={summary.balanceCents} note="Raised minus spent" />
          </dl>
          <div className="space-y-1 border-t-2 border-rule-soft px-4 py-3 text-sm">
            {summary.inKindCents > 0 ? (
              <p>
                Plus {formatEcCents(summary.inKindCents)} in gifts of goods and time. That is an{" "}
                <strong>estimated value</strong>, so it is not in the totals or the balance.
              </p>
            ) : null}
            <p>Approved entries only. Amounts in EC$; US$ at the fixed rate of 2.70.</p>
          </div>
        </div>

        <div className="mt-4 rounded-md border-2 border-rule-soft bg-ground-2 px-4 py-3">
          <p className="font-semibold">Running costs</p>
          {share.percentLabel ? (
            <>
              <p className="mt-1">
                <span className="paint text-3xl text-data">{share.percentLabel}</span>{" "}
                <span>of all spending</span>
              </p>
              <p className="mt-1 text-sm text-ink-muted">
                {formatEcCents(share.runningCents)} of {formatEcCents(share.spentCents)} went on
                running costs (admin spending plus bank and payment fees) rather than projects.
              </p>
            </>
          ) : (
            <p className="mt-1 text-ink-muted">Nothing has been spent yet.</p>
          )}
        </div>
      </Section>

      <Section id="charts" title="In and out, month by month">
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="lg:col-span-2">
            <MonthChart months={monthlyInOut(entries)} title="Money in and out each month" />
          </div>
          {summary.spentCents !== 0 ? (
            <>
              <ShareChart
                title="Where the money went, by project"
                nameHeader="Project"
                shares={spendingByProject(entries)}
                totalCents={summary.spentCents}
              />
              <ShareChart
                title="Where the money went, by type"
                nameHeader="Type"
                shares={spendingByCategory(entries)}
                totalCents={summary.spentCents}
              />
            </>
          ) : null}
        </div>
      </Section>

      <Section
        id="money-in"
        title="Money in"
        sub="Every gift and payment received. Donors are named only if they agreed."
      >
        <Origins entries={moneyIn} />
        <Table
          className="mt-4"
          caption={`Money in: ${moneyIn.length} ${moneyIn.length === 1 ? "entry" : "entries"}, newest first`}
          rows={moneyIn}
          rowKey={(e) => e.id}
          rowId={(e) => `entry-${e.number}`}
          columns={inColumns(correctedBy)}
          empty={<p className="mt-4 text-ink-muted">No money in has been approved yet.</p>}
        />
      </Section>

      <Section
        id="money-out"
        title="Money out"
        sub="Every payment, with who was paid and the receipt. People paid for work are counted, not named."
      >
        <Table
          caption={`Money out: ${moneyOut.length} ${moneyOut.length === 1 ? "entry" : "entries"}, newest first`}
          rows={moneyOut}
          rowKey={(e) => e.id}
          rowId={(e) => `entry-${e.number}`}
          columns={outColumns(correctedBy)}
          empty={<p className="text-ink-muted">No money out has been approved yet.</p>}
        />
      </Section>

      {view.project ? null : <BankChecks view={view} ledger={ledger} />}

      <Section id="download" title="Check it yourself">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          {/* A plain link: the CSV is a file, not a page, so no client-side navigation. */}
          <a href={csvHref(view)} download className={buttonClasses("secondary", "md")}>
            <DownloadIcon size={20} /> Download these entries (CSV)
          </a>
          <ShareOnWhatsApp
            url={absoluteUrl(everyDollarHref(view))}
            text={`Every dollar (${view.project ? ledger.project?.name : SCOPE_LABELS[view.scope]}): ${SITE.name}`}
            variant="secondary"
          />
        </div>
        <p className="mt-3 max-w-[65ch] text-sm text-ink-muted">
          The CSV opens in any spreadsheet. It holds the same public entries as this page and
          nothing private: no contact details, no names of people paid, no names of donors who asked
          not to be named.
        </p>
        {view.scope === "fund" && !view.project ? (
          <p className="mt-3 max-w-[65ch] text-sm">
            The {SITE.fundName} is independent of any party or government.{" "}
            <Link href={FUND_HREF} prefetch={false}>
              About the Fund
            </Link>
          </p>
        ) : null}
      </Section>
    </>
  );
}

function Section({
  id,
  title,
  sub,
  children,
}: {
  id: string;
  title: string;
  sub?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={`${id}-title`} id={id} className="mt-12 scroll-mt-4 first:mt-0">
      <h2 id={`${id}-title`} className="text-2xl font-bold text-balance">
        {title}
      </h2>
      {sub ? <p className="mt-0.5 max-w-[65ch] text-ink-muted">{sub}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Figure({ label, cents, note }: { label: string; cents: number; note?: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-4 py-3 sm:flex-col sm:flex-nowrap sm:justify-start">
      <dt className="font-semibold">{label}</dt>
      <dd className="ml-auto min-w-0 text-right sm:ml-0 sm:text-left">
        <MoneyAmount
          cents={cents}
          size="lg"
          showUsd
          className="max-w-full [overflow-wrap:anywhere]"
        />
        {note ? <span className="block text-sm text-ink-muted">{note}</span> : null}
      </dd>
    </div>
  );
}

function Origins({ entries }: { entries: PublicEntry[] }) {
  const o = giftOrigins(entries);
  const rows: [string, number][] = [
    ["From home (local)", o.localCents],
    ["From the diaspora", o.diasporaCents],
    ["Not recorded (collections, anonymous cash)", o.unknownCents],
  ];
  return (
    <div className="rounded-md border-2 border-rule-soft bg-ground-2 px-4 py-3">
      <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-3">
        {rows.map(([label, cents]) => (
          <div key={label}>
            <dt className="text-sm text-ink-muted">{label}</dt>
            <dd>
              <MoneyAmount cents={cents} />
            </dd>
          </div>
        ))}
      </dl>
      {o.inKindCents > 0 ? (
        <p className="mt-2 text-sm">
          In-kind gifts (goods, a truck for the day, skilled time):{" "}
          <strong>{formatEcCents(o.inKindCents)}, estimated value</strong>. Not counted in the
          totals above.
        </p>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// The two lists
// ---------------------------------------------------------------------------

function EntryCell({ e, correctedBy }: { e: PublicEntry; correctedBy: Map<number, number[]> }) {
  const fixes = correctedBy.get(e.number) ?? [];
  return (
    <span className="flex flex-col items-end gap-1 text-right @min-[36rem]:items-start @min-[36rem]:text-left">
      <span className="inline-flex flex-wrap items-center gap-1.5 font-semibold tabular-nums">
        #{e.number} {e.isSample ? <SampleTag /> : null}
      </span>
      {e.correctsNumber !== null ? (
        <a
          href={`#entry-${e.correctsNumber}`}
          className={cx(
            LINK_CLASSES,
            "inline-flex min-h-11 items-center self-end text-sm @min-[36rem]:self-start",
          )}
        >
          Corrects entry #{e.correctsNumber}
        </a>
      ) : null}
      {fixes.length > 0 ? (
        <span className="inline-flex items-start gap-1 text-sm">
          <WarningIcon size={16} className="mt-0.5 shrink-0" />
          <span>
            Corrected by{" "}
            {fixes.map((n, i) => (
              <span key={n}>
                {i > 0 ? ", " : null}
                <a href={`#entry-${n}`} className={LINK_CLASSES}>
                  entry #{n}
                </a>
              </span>
            ))}
          </span>
        </span>
      ) : null}
    </span>
  );
}

function AmountCell({ e }: { e: PublicEntry }) {
  const original = originalAmountLabel(e);
  return (
    <span className="flex flex-col items-end gap-0.5">
      <MoneyAmount cents={e.amountCents} />
      {e.isEstimate ? <Tag>Estimated value</Tag> : null}
      {original ? <span className="text-sm text-ink-muted">{original}</span> : null}
      {e.feesCents > 0 ? (
        <span className="text-sm text-ink-muted">
          {e.direction === "in" ? "Less" : "Plus"} {formatEcCents(e.feesCents)} fees
        </span>
      ) : null}
    </span>
  );
}

function Approvals({ e }: { e: PublicEntry }) {
  const { enteredBy, approvedBy } = approvalLabel(e);
  return (
    <span className="text-sm">
      Entered by the {enteredBy}. Approved by {approvedBy === "Admin" ? "the" : "a"} {approvedBy},{" "}
      {formatDate(e.approvedAt)}.
    </span>
  );
}

function ProjectCell({ e }: { e: PublicEntry }) {
  if (!e.project) {
    return <span className="text-ink-muted">{BUCKET_LABELS[e.bucket]} (general)</span>;
  }
  return (
    <Link href={`/projects/${e.project.slug}`} prefetch={false}>
      {e.project.name}
    </Link>
  );
}

function Ask({ e }: { e: PublicEntry }) {
  return (
    <a
      href={`/contact?ref=${e.number}`}
      className={cx(
        LINK_CLASSES,
        "inline-flex min-h-11 items-center self-start text-sm whitespace-nowrap",
      )}
    >
      Ask about #{e.number}
    </a>
  );
}

function inColumns(correctedBy: Map<number, number[]>): TableColumn<PublicEntry>[] {
  return [
    { key: "entry", header: "Entry", render: (e) => <EntryCell e={e} correctedBy={correctedBy} /> },
    {
      key: "date",
      header: "Date",
      render: (e) => <time dateTime={e.occurredOn}>{formatDate(e.occurredOn)}</time>,
    },
    { key: "amount", header: "Amount", numeric: true, render: (e) => <AmountCell e={e} /> },
    { key: "from", header: "From", render: (e) => e.donorName ?? "Anonymous donor" },
    { key: "for", header: "For", render: (e) => <ProjectCell e={e} /> },
    {
      key: "type",
      header: "Type",
      wide: true,
      render: (e) => (
        <span className="flex flex-col">
          <span>{METHOD_LABELS[e.method]}</span>
          <span className="text-sm break-words text-ink-muted">{e.description}</span>
        </span>
      ),
    },
    {
      key: "checked",
      header: "Checked",
      wide: true,
      render: (e) => (
        <span className="flex flex-col gap-1">
          <Approvals e={e} />
          <Ask e={e} />
        </span>
      ),
    },
  ];
}

function outColumns(correctedBy: Map<number, number[]>): TableColumn<PublicEntry>[] {
  return [
    { key: "entry", header: "Entry", render: (e) => <EntryCell e={e} correctedBy={correctedBy} /> },
    {
      key: "date",
      header: "Date",
      render: (e) => <time dateTime={e.occurredOn}>{formatDate(e.occurredOn)}</time>,
    },
    { key: "amount", header: "Amount", numeric: true, render: (e) => <AmountCell e={e} /> },
    {
      key: "what",
      header: "What for",
      wide: true,
      render: (e) => (
        <span className="flex flex-col">
          <span className="break-words">{e.description}</span>
          <span className="text-sm text-ink-muted">
            {e.category ? CATEGORY_LABELS[e.category] : "Other"} · {METHOD_LABELS[e.method]}
          </span>
        </span>
      ),
    },
    { key: "paid", header: "Paid to", render: (e) => payeeLabel(e.payee) },
    { key: "project", header: "Project", render: (e) => <ProjectCell e={e} /> },
    {
      key: "receipt",
      header: "Receipt",
      render: (e) =>
        e.receiptId ? (
          <a
            href={`/files/${e.receiptId}`}
            target="_blank"
            rel="noopener"
            className={cx(
              LINK_CLASSES,
              "inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap",
            )}
          >
            See receipt
            <ExternalIcon size={16} />
            <span className="sr-only">for entry #{e.number} (opens in a new tab)</span>
          </a>
        ) : (
          <span className="text-sm text-ink-muted">Not posted yet</span>
        ),
    },
    {
      key: "checked",
      header: "Checked",
      wide: true,
      render: (e) => (
        <span className="flex flex-col gap-1">
          <Approvals e={e} />
          <Ask e={e} />
        </span>
      ),
    },
  ];
}

// ---------------------------------------------------------------------------
// Bank checks: Reconciled per month per bucket
// ---------------------------------------------------------------------------

function BankChecks({ view, ledger }: { view: MoneyView; ledger: Ledger }) {
  const buckets = viewBuckets(view);
  const months = monthChecks(ledger.entries, ledger.checks, buckets);
  return (
    <Section
      id="bank-checks"
      title="Checked against the bank"
      sub="Every month, one person compares the books with the bank statement and a second person checks it."
    >
      <Table
        caption="Bank checks by month"
        captionHidden
        rows={months}
        rowKey={(m) => m.month}
        columns={[
          { key: "month", header: "Month", render: (m) => formatMonth(m.month) },
          ...buckets.map((bucket): TableColumn<(typeof months)[number]> => ({
            key: bucket,
            header: `${BUCKET_LABELS[bucket]} account`,
            // Holds a sentence when the books differ; stacked, it reads under its label.
            wide: true,
            render: (m) => {
              const check = m.byBucket.find((b) => b.bucket === bucket)?.check;
              if (!check) return <span className="text-ink-muted">Not checked yet</span>;
              return (
                <span className="flex flex-col gap-0.5">
                  <span className="inline-flex items-center gap-1.5 font-semibold whitespace-nowrap">
                    <CompletedIcon size={18} className="shrink-0" /> Reconciled
                  </span>
                  {check.differenceCents !== 0 ? (
                    <span className="text-sm">
                      Bank and books differ by {formatEcCents(check.differenceCents)}:{" "}
                      {check.explanation}
                    </span>
                  ) : (
                    <span className="text-sm text-ink-muted">Bank and books agree</span>
                  )}
                </span>
              );
            },
          })),
        ]}
        empty={<p className="text-ink-muted">No months to check yet.</p>}
      />
    </Section>
  );
}
