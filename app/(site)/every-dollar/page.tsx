import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { SectionLoading } from "@/components/home/Section";
import { EveryDollarLedger } from "@/components/money/EveryDollar";
import { MonthlyReports } from "@/components/money/MonthlyReports";
import { Kweyol, PageFoot, PageHeader } from "@/components/site";
import { Link } from "@/components/ui";
import { ChevronRightIcon, InfoIcon } from "@/components/ui/icons";
import { KWEYOL } from "@/lib/kweyol";
import { pageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Every Dollar",
  description:
    "Every dollar raised and spent for Colihaut, Dublanc (including Syndicate) and Bioche: each gift, each payment with its receipt, checked by two people and against the bank every month.",
  path: "/every-dollar",
});

/** When the words on this page last changed. Update it when you edit the copy. */
const COPY_UPDATED = "2026-12-22";

/**
 * Every Dollar (plan, section 5): the totals per set of books, the charts, every approved
 * entry in and out, the monthly bank checks and a CSV of it all. The books (and one
 * project) are chosen in the URL, so any view can be shared.
 */
export default function EveryDollarPage({ searchParams }: PageProps<"/every-dollar">) {
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Every Dollar" }]}
        kicker={<Kweyol phrase={KWEYOL.everyDollar} />}
        title="Every Dollar"
        lead="Every dollar raised and every dollar spent, with the receipts. Nothing is hidden, and nothing is ever deleted."
      />

      <div className="mb-8 grid gap-3 lg:grid-cols-2 lg:gap-4">
        <HowToRead />
        <Promises />
      </div>

      <Suspense fallback={<SectionLoading what="money records" className="min-h-96" />}>
        <EveryDollarLedger searchParams={searchParams} />
      </Suspense>

      <Suspense fallback={<SectionLoading what="monthly reports" className="mt-12 min-h-24" />}>
        <MonthlyReports searchParams={searchParams} />
      </Suspense>

      <p className="mt-12 max-w-[65ch] rounded-md border-2 border-rule-soft px-4 py-3">
        <strong>Question about a transaction?</strong> Every entry has a number.{" "}
        <Link href="/contact" prefetch={false}>
          Ask us about it
        </Link>{" "}
        and we will show you the paperwork.
      </p>

      <PageFoot
        path="/every-dollar"
        shareText={`Every Dollar: ${SITE.name}`}
        sources={["money", "reconciliations", "projects", "reports"]}
        contentUpdated={COPY_UPDATED}
      />
    </>
  );
}

/**
 * A folded explainer: closed at first, so on a phone the totals are on the first screens,
 * and one tap (no script) opens the words.
 */
function Explainer({
  id,
  title,
  icon,
  className,
  children,
}: {
  id: string;
  title: string;
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <details className={`group self-start rounded-md border-2 ${className ?? ""}`}>
      <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-3 px-4 py-2">
        <h2 id={id} className="flex items-center gap-2 text-lg font-bold">
          {icon}
          {title}
        </h2>
        <ChevronRightIcon className="shrink-0 text-action transition-transform duration-[var(--dur-base)] ease-out group-open:rotate-90" />
      </summary>
      <div className="px-4 pb-4">{children}</div>
    </details>
  );
}

function HowToRead() {
  return (
    <Explainer
      id="how-to-read-title"
      title="How to read this page"
      icon={<InfoIcon size={22} className="shrink-0" />}
      className="border-rule-soft bg-ground-2"
    >
      <ul className="mt-1 max-w-[60ch] list-disc space-y-2 pl-5">
        <li>
          <strong>Raised</strong> is money that came in. <strong>Spent</strong> is money that went
          out, bank fees included. <strong>Balance</strong> is raised minus spent: what should be in
          the bank.
        </li>
        <li>
          There are separate <strong>books</strong>: the campaign&rsquo;s own money, gifts given for
          one named project, and the {SITE.fundName}. Pick one with the tabs. They are only added
          together where the page says so.
        </li>
        <li>
          Gifts of goods or time (cement, a truck for the day) show at an{" "}
          <strong>estimated value</strong>. They are not counted in the totals.
        </li>
        <li>
          Every entry has a number, like <strong>#12</strong>. A mistake is never rubbed out: a new
          entry corrects it, and both stay on the page.
        </li>
        <li>
          All amounts are in EC$. The US$ figure uses the fixed rate of 2.70. Gifts sent in another
          currency also show the amount sent and the rate used.
        </li>
      </ul>
    </Explainer>
  );
}

function Promises() {
  return (
    <Explainer id="promises-title" title="Our rules for money" className="border-ink bg-ground">
      <ul className="mt-1 max-w-[60ch] list-disc space-y-2 pl-5">
        <li>
          We never delete or change a past entry. Mistakes are fixed with a new correction entry.
        </li>
        <li>
          Two people sign off every entry. Nobody can approve their own entry, including Danphil.
          Fund money is approved by a Fund Board member.
        </li>
        <li>An entry shows here only once it is approved.</li>
        <li>
          Every month the balance is checked against the bank statement, and the month is marked{" "}
          <strong>Reconciled</strong>.
        </li>
        <li>
          Donors are named only if they agree. People paid for work are counted (&ldquo;3 workers, 2
          days&rdquo;), not named. Businesses are always named.
        </li>
        <li>
          Receipts are posted with private details blacked out: account numbers, ID numbers,
          personal phone numbers and home addresses.
        </li>
      </ul>
    </Explainer>
  );
}
