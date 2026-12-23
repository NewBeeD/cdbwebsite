import { connection } from "next/server";
import { SectionUnavailable } from "@/components/home/Section";
import { Link } from "@/components/ui";
import { DownloadIcon } from "@/components/ui/icons";
import { formatMonth, parseMoneyView, SCOPE_LABELS } from "@/lib/every-dollar";
import { getPublicReports } from "@/lib/reports.server";
import type { MonthReports } from "@/lib/reports";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Every Dollar's monthly reports (plan, section 5): the full PDF and the one-page sheet that
 * goes up on the village notice boards, for the books the visitor is looking at. Streams in
 * on its own, after the ledger.
 */
export async function MonthlyReports({ searchParams }: { searchParams: SearchParams }) {
  const view = parseMoneyView(await searchParams);
  if (view.project) return null;
  await connection();
  let months: MonthReports[];
  try {
    months = await getPublicReports(view.scope);
  } catch (error) {
    console.error("Every Dollar: could not load the monthly reports", error);
    return <SectionUnavailable what="monthly reports" />;
  }

  return (
    <section
      aria-labelledby="reports-title"
      data-brand={view.scope === "fund" ? "fund" : undefined}
      className="mt-12 text-ink"
    >
      <h2 id="reports-title" className="text-2xl font-bold">
        Monthly reports
      </h2>
      <p className="mt-2 max-w-[65ch]">
        Each month we make a full report and a one-page summary for{" "}
        <strong>{SCOPE_LABELS[view.scope]}</strong>. The summary is printed and put up on notice
        boards in Colihaut, Dublanc and Bioche. The paper and the website show the same figures.
      </p>
      {months.length === 0 ? (
        <p className="mt-3 text-ink-muted">No monthly reports for these books yet.</p>
      ) : (
        <ul className="mt-4 flex flex-col divide-y-2 divide-rule-soft border-y-2 border-rule-soft">
          {months.map((m) => (
            <li
              key={m.month}
              className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:gap-6"
            >
              <span className="min-w-40 font-bold">{formatMonth(m.month)}</span>
              {m.full ? (
                <Link
                  href={`/files/${m.full.id}`}
                  prefetch={false}
                  className="inline-flex min-h-11 items-center gap-2"
                >
                  <DownloadIcon size={18} className="shrink-0" /> Full report (PDF)
                </Link>
              ) : null}
              {m.summary ? (
                <Link
                  href={`/files/${m.summary.id}`}
                  prefetch={false}
                  className="inline-flex min-h-11 items-center gap-2"
                >
                  <DownloadIcon size={18} className="shrink-0" /> One-page summary (PDF, to print)
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
