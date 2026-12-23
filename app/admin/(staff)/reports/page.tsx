import type { Metadata } from "next";
import NextLink from "next/link";
import { Banner, Breadcrumbs, Button, Card, SelectField, TextField } from "@/components/ui";
import { canPublishReport, canEnterMoney } from "@/lib/auth/roles";
import { requireStaff } from "@/lib/auth/staff";
import { formatDateTime } from "@/lib/dates";
import {
  DEFAULT_SCOPE,
  SCOPES,
  SCOPE_LABELS,
  SCOPE_TOTAL_LABELS,
  formatMonth,
} from "@/lib/every-dollar";
import { dominicaToday, recentEndedMonths } from "@/lib/money-entry";
import { getAdminReports } from "@/lib/reports.server";
import {
  ASK_MAX,
  REPORT_FORMAT_LABELS,
  REPORT_MONTHS_BACK,
  cleanLine,
  latestByMonth,
} from "@/lib/reports";
import { publishReports } from "./actions";

export const metadata: Metadata = { title: "Reports" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/**
 * The monthly report button (plan: "Transparency for people without internet"). Pick the
 * books and a month that has ended; preview the full report and the one-page notice-board
 * sheet; then the treasurer (or admin) publishes both, and they are listed on Every Dollar.
 * Everything in them comes from approved entries only.
 */
export default async function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  const staff = await requireStaff("reports");
  const params = await searchParams;
  const today = dominicaToday();
  const months = recentEndedMonths(today, REPORT_MONTHS_BACK);
  const books = (SCOPES as readonly string[]).includes(one(params.books))
    ? one(params.books)
    : DEFAULT_SCOPE;
  const month = months.includes(one(params.month)) ? one(params.month) : months[0];
  const reports = await getAdminReports();
  const error = cleanLine(one(params.error)).slice(0, 300);
  const publishes = canEnterMoney(staff.roles) || canPublishReport(staff.roles, "fund");

  return (
    <main className="flex flex-col gap-8">
      <Breadcrumbs items={[{ href: "/admin/reports", label: "Reports" }]} />
      {params.saved ? (
        <Banner variant="success" title="Reports published.">
          Both PDFs are saved and listed on the public Every Dollar page. Print the one-page summary
          for the notice boards in Colihaut, Dublanc and Bioche.
        </Banner>
      ) : null}
      {error ? <Banner variant="error" title={error} /> : null}

      <header className="flex max-w-[65ch] flex-col gap-2">
        <h1 className="text-3xl font-bold">Monthly reports</h1>
        <p className="text-ink-muted">
          Once a month has ended, make its report: a full PDF (summary, chart, every entry in and
          out, the bank check and each project&rsquo;s progress) and a one-page summary in large
          type for village notice boards. Only approved entries are counted, so it matches the
          public page.
        </p>
        <p className="text-ink-muted">
          Best done after the month&rsquo;s bank check, so the report can say
          &ldquo;Reconciled&rdquo;. A saved report is never changed: if figures change later, make a
          new one and it replaces the old one on the website (the old one is kept).
        </p>
      </header>

      <Card as="section" aria-labelledby="make-heading" className="flex flex-col gap-5">
        <h2 id="make-heading" className="text-2xl font-bold">
          Make a report
        </h2>
        {/* Preview: a plain GET that opens the PDF; publishing posts the same fields. */}
        <form method="get" action="/admin/reports/preview" className="flex max-w-xl flex-col gap-5">
          <SelectField
            name="books"
            label="Which books"
            hint={SCOPE_TOTAL_LABELS[books as keyof typeof SCOPE_TOTAL_LABELS]}
            defaultValue={books}
            options={SCOPES.map((s) => ({ value: s, label: SCOPE_LABELS[s] }))}
          />
          <SelectField
            name="month"
            label="Month"
            hint="Only months that have ended."
            defaultValue={month}
            options={months.map((m) => ({ value: m, label: formatMonth(m) }))}
          />
          <fieldset className="flex flex-col gap-4">
            <legend className="mb-2 font-semibold">
              The &ldquo;Questions?&rdquo; line on the notice-board sheet
            </legend>
            <TextField
              name="askInPerson"
              label="Ask in person: when and where"
              hint="For example: Saturday 10 January, 10am, at the community centre. Left empty, the sheet shows a blank line to write on."
              defaultValue={cleanLine(one(params.askInPerson))}
              maxLength={ASK_MAX}
              autoComplete="off"
            />
            <TextField
              name="whatsApp"
              label="WhatsApp number"
              hint="Left empty, the sheet shows a blank line."
              defaultValue={cleanLine(one(params.whatsApp))}
              maxLength={ASK_MAX}
              inputMode="tel"
              autoComplete="off"
            />
          </fieldset>
          <div className="flex flex-wrap gap-3">
            <Button
              type="submit"
              name="format"
              value="full"
              variant="secondary"
              formTarget="_blank"
            >
              Preview the full report
            </Button>
            <Button
              type="submit"
              name="format"
              value="summary"
              variant="secondary"
              formTarget="_blank"
            >
              Preview the one-page summary
            </Button>
          </div>
          {publishes ? (
            <div className="flex flex-col gap-2 border-t-2 border-rule-soft pt-4">
              <p>
                Checked the previews? Publishing saves both PDFs and lists them on Every Dollar.
                Fund reports can also be published by a Fund board member.
              </p>
              <Button type="submit" formAction={publishReports} className="self-start">
                Publish both reports
              </Button>
            </div>
          ) : (
            <p className="text-ink-muted">
              The treasurer or admin publishes reports. You can preview them here.
            </p>
          )}
        </form>
      </Card>

      <section aria-labelledby="saved-heading" className="flex flex-col gap-3">
        <h2 id="saved-heading" className="text-2xl font-bold">
          Published reports
        </h2>
        {reports.length === 0 ? (
          <p className="text-ink-muted">No reports yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {SCOPES.flatMap((scope) =>
              latestByMonth(reports.filter((r) => r.books === scope)).map((m) => {
                const versions = reports.filter((r) => r.books === scope && r.month === m.month);
                return (
                  <Card as="li" key={`${scope}-${m.month}`} className="flex flex-col gap-2">
                    <h3 className="text-lg font-bold">
                      {formatMonth(m.month)}: {SCOPE_LABELS[scope]}
                    </h3>
                    <p className="flex flex-wrap gap-x-4 gap-y-1">
                      {(["full", "summary"] as const).map((f) =>
                        m[f] ? (
                          <NextLink key={f} href={`/files/${m[f].id}`} prefetch={false}>
                            {REPORT_FORMAT_LABELS[f]} (PDF)
                          </NextLink>
                        ) : null,
                      )}
                    </p>
                    <p className="text-sm text-ink-muted">
                      Latest saved {formatDateTime(versions[0].savedAt)} by {versions[0].savedBy}.
                      {m.replaced
                        ? ` ${m.replaced} older ${m.replaced === 1 ? "version" : "versions"} kept.`
                        : ""}
                    </p>
                  </Card>
                );
              }),
            )}
          </ul>
        )}
      </section>
    </main>
  );
}
