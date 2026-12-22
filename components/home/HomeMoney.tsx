import { connection } from "next/server";
import { Suspense } from "react";
import { ButtonLink, Link, MoneyAmount, SampleTag } from "@/components/ui";
import { CompletedIcon } from "@/components/ui/icons";
import { dbDay, formatDate } from "@/lib/dates";
import { getHomeMoney, type HomeMoney as HomeMoneyData } from "@/lib/home.server";
import { monthEnd } from "@/lib/ledger";
import { formatEcCents } from "@/lib/money";
import { FUND_HREF, SITE } from "@/lib/site";
import { HomeSection, SectionLoading, SectionUnavailable } from "./Section";

/**
 * Raised | Spent | Balance for the campaign's books (campaign money plus gifts for named
 * projects), labelled as exactly that. The Fund keeps its own books and is never added in.
 */
export function HomeMoney() {
  return (
    <HomeSection
      id="money"
      title="Every dollar"
      sub="Campaign money and gifts for named projects. Approved entries only."
    >
      <Suspense fallback={<SectionLoading what="money totals" className="min-h-56" />}>
        <MoneyBox />
      </Suspense>
      <p className="mt-4 max-w-[65ch] text-sm text-ink-muted">
        The {SITE.fundName} is not counted here. It keeps its own books.{" "}
        <Link href={FUND_HREF} prefetch={false}>
          See the Fund
        </Link>
      </p>
    </HomeSection>
  );
}

async function MoneyBox() {
  await connection();
  let money: HomeMoneyData;
  try {
    money = await getHomeMoney();
  } catch (error) {
    console.error("Home: could not load the money summary", error);
    return <SectionUnavailable what="money totals" />;
  }

  return (
    <div className="rounded-md border-2 border-ink bg-ground">
      {money.hasSample ? (
        <p className="flex items-center gap-2 border-b-2 border-rule-soft px-4 py-2 text-sm">
          <SampleTag /> These figures are sample data for testing, not real money.
        </p>
      ) : null}
      <dl className="grid divide-y-2 divide-rule-soft sm:grid-cols-3 sm:divide-x-2 sm:divide-y-0">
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
      <div className="flex flex-col gap-3 border-t-2 border-rule-soft px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1 text-sm">
          {money.inKindCents > 0 ? (
            <p>
              Plus {formatEcCents(money.inKindCents)} in gifts of goods and time (estimated value,
              not in the balance).
            </p>
          ) : null}
          {money.reconciled.map((r) => (
            <p key={r.bucket} className="flex items-start gap-1.5">
              <CompletedIcon size={18} className="mt-0.5 shrink-0" />
              <span>
                {r.bucket === "campaign" ? "Campaign account" : "Project gifts account"} checked
                against the bank statement up to {formatDate(dbDay(monthEnd(r.month)))}.
              </span>
            </p>
          ))}
          {!money.hasEntries ? <p>No money has been recorded yet.</p> : null}
        </div>
        <ButtonLink href="/every-dollar" className="shrink-0">
          See every dollar
        </ButtonLink>
      </div>
    </div>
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
