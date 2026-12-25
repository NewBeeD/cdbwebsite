import { connection } from "next/server";
import { Link, MoneyAmount, SampleTag } from "@/components/ui";
import { CompletedIcon } from "@/components/ui/icons";
import { SectionUnavailable } from "@/components/home/Section";
import { dbDay, formatDate } from "@/lib/dates";
import { everyDollarHref } from "@/lib/every-dollar";
import { getFundMoney, type FundMoney } from "@/lib/fund.server";
import { monthEnd, type MoneySummary } from "@/lib/ledger";
import { formatEcCents } from "@/lib/money";
import { FUND_HREF } from "@/lib/site";
import { cx } from "@/lib/cx";

/**
 * The Constituency Development Fund's own Raised | Spent | Balance, in the Fund's paint.
 * Always its own box with its own label: these figures are never added to the campaign's.
 * The full box, for the Fund's page; the home page uses FundLine below.
 */
export async function FundTotals({ className }: { className?: string }) {
  await connection();
  let money: FundMoney;
  try {
    money = await getFundMoney();
  } catch (error) {
    console.error("Fund totals: could not load the Fund's money", error);
    return <SectionUnavailable what="the Fund's money" />;
  }

  const books = everyDollarHref({ scope: "fund" });
  return (
    <div
      data-brand="fund"
      className={cx("rounded-md border border-rule-soft bg-ground text-ink", className)}
    >
      <div className="border-b border-rule-soft px-4 py-3">
        <p className="font-bold">The Fund&rsquo;s books</p>
        <p className="text-sm text-ink-muted">
          Independent of any party or government. Not added to the campaign&rsquo;s figures.
          Approved entries only.
        </p>
      </div>
      {money.hasSample ? (
        <p className="flex items-center gap-2 border-b border-rule-soft px-4 py-2.5 text-sm">
          <SampleTag /> These figures are sample data for testing, not real money.
        </p>
      ) : null}
      {money.hasEntries ? (
        <dl className="grid divide-y divide-rule-soft bg-ground-2 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <Figure label="Raised" cents={money.raisedCents} />
          <Figure
            label="Spent"

            cents={money.spentCents}
            note={
              money.feesCents > 0
                ? `Includes ${formatEcCents(money.feesCents)} in bank fees`
                : undefined
            }
          />
          <Figure label="Balance" cents={money.balanceCents} note="Raised minus spent" />
        </dl>
      ) : (
        <p className="bg-ground-2 px-4 py-4">
          No Fund money has been recorded yet. The Fund is still being set up, with its own bank
          account and Board.
        </p>
      )}
      <div className="flex flex-col gap-2 px-4 py-3 text-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="space-y-1">
          {money.inKindCents > 0 ? (
            <p>
              Plus {formatEcCents(money.inKindCents)} in gifts of goods and time (estimated value,
              not in the balance).
            </p>
          ) : null}
          {money.reconciledMonth ? (
            <p className="flex items-start gap-1.5">
              <CompletedIcon size={18} className="mt-0.5 shrink-0" />
              <span>
                Fund account checked against the bank statement up to{" "}
                {formatDate(dbDay(monthEnd(money.reconciledMonth)))}.
              </span>
            </p>
          ) : null}
        </div>
        <p className="flex flex-wrap gap-x-5">
          <Link href={books} prefetch={false} className="min-h-11 items-center">
            See the Fund&rsquo;s every dollar
          </Link>
        </p>
      </div>
    </div>
  );
}

function Figure({ label, cents, note }: { label: string; cents: number; note?: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-4 py-3 sm:flex-col sm:flex-nowrap sm:justify-start">
      <dt className="font-semibold text-ink-muted">{label}</dt>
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

/**
 * The home page's short version, for inside the home money box: the Fund's three figures
 * in one sentence, in the Fund's paint. Kept small: the home page has a tight weight
 * budget. The full box is on /fund.
 */
export function FundLine({ money }: { money: MoneySummary }) {
  return (
    <div data-brand="fund" className="border-t border-rule-soft px-4 py-3 text-ink">
      <p>
        <strong>The Development Fund&rsquo;s own books</strong>, never added in:{" "}
        {money.hasEntries
          ? `${formatEcCents(money.raisedCents)} raised, ${formatEcCents(money.spentCents)} spent, ${formatEcCents(money.balanceCents)} balance.`
          : "no Fund money recorded yet."}{" "}
        <Link href={FUND_HREF} prefetch={false}>
          About the Fund
        </Link>
      </p>
    </div>
  );
}
