import type { Metadata } from "next";
import NextLink from "next/link";
import { Banner, Breadcrumbs, Button, Card, SelectField } from "@/components/ui";
import { CompletedIcon } from "@/components/ui/icons";
import { canCheckReconciliation, canEnterMoney } from "@/lib/auth/roles";
import { requireStaff } from "@/lib/auth/staff";
import { dbDay, formatDateTime } from "@/lib/dates";
import { formatEcCents } from "@/lib/money";
import { bookBalanceFor, getReconcileOverview, pendingOnOrBefore } from "@/lib/money-admin.server";
import {
  BUCKET_LABELS,
  BUCKETS,
  dominicaToday,
  parseReconcileMonth,
  recentEndedMonths,
  type Bucket,
} from "@/lib/money-entry";
import { CheckButton, PrepareForm } from "../_components/reconcile-forms";

export const metadata: Metadata = { title: "Bank checks" };

const monthName = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${iso.slice(0, 7)}-01T00:00:00Z`),
  );

/**
 * Monthly bank checks (reconciliation): the treasurer prepares one from the statement, a
 * second person checks it, and the month shows "Reconciled" on Every Dollar. The database
 * works out the book balance itself and copies the prepared figures when it is checked.
 */
export default async function ReconcilePage({ searchParams }: PageProps<"/admin/money/reconcile">) {
  const staff = await requireStaff("money");
  const params = await searchParams;
  const today = dominicaToday();
  const enters = canEnterMoney(staff.roles);
  const { checked, waiting } = await getReconcileOverview();

  const bucket = (BUCKETS as readonly string[]).includes(String(params.bucket))
    ? (params.bucket as Bucket)
    : null;
  const month = typeof params.month === "string" ? parseReconcileMonth(params.month, today) : null;
  const alreadyChecked =
    bucket && month && checked.some((c) => c.bucket === bucket && dbDay(c.month) === month);
  const [bookCents, pendingCount] =
    enters && bucket && month && !alreadyChecked
      ? await Promise.all([bookBalanceFor(bucket, month), pendingOnOrBefore(bucket, month)])
      : [null, 0];

  return (
    <main className="flex flex-col gap-8">
      <Breadcrumbs
        items={[
          { href: "/admin/money", label: "Money" },
          { href: "/admin/money/reconcile", label: "Bank checks" },
        ]}
      />
      {params.checked ? (
        <Banner variant="success" title="Checked against the statement.">
          The month shows as reconciled on the public Every Dollar page.
        </Banner>
      ) : null}
      {params.prepared ? (
        <Banner variant="success" title="Bank check saved.">
          A second person checks it against the statement before the month shows as reconciled.
        </Banner>
      ) : null}
      <header>
        <h1 className="text-3xl font-bold">Bank checks</h1>
        <p className="mt-1 max-w-[65ch] text-ink-muted">
          Every month, each set of books is checked against its bank statement by two people. Then
          the month shows &ldquo;Reconciled&rdquo; on the public page.
        </p>
      </header>

      <section aria-labelledby="waiting-heading" className="flex flex-col gap-3">
        <h2 id="waiting-heading" className="text-2xl font-bold">
          Waiting to be checked
        </h2>
        {waiting.length === 0 ? (
          <p className="text-ink-muted">Nothing is waiting.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {waiting.map((d) => {
              const mine = d.preparedById === staff.id;
              const allowed = canCheckReconciliation(staff, d);
              return (
                <Card as="li" key={d.id} className="flex flex-col gap-2">
                  <h3 className="text-lg font-bold">
                    {BUCKET_LABELS[d.bucket]}: {monthName(dbDay(d.month))}
                  </h3>
                  <p>
                    Bank {formatEcCents(d.bankBalanceCents)} · Books{" "}
                    {formatEcCents(d.bookBalanceCents)} · Difference{" "}
                    {formatEcCents(d.differenceCents)}
                  </p>
                  {d.explanation ? <p>Explanation: {d.explanation}</p> : null}
                  <p className="text-sm text-ink-muted">
                    Prepared by {d.preparedBy.displayName}, {formatDateTime(d.createdAt)}.{" "}
                    {d.statementId ? (
                      <NextLink href={`/admin/files/${d.statementId}`}>See the statement</NextLink>
                    ) : (
                      "No statement uploaded."
                    )}
                  </p>
                  {mine ? (
                    <p>You prepared this, so someone else checks it.</p>
                  ) : allowed ? (
                    <CheckButton
                      draftId={d.id}
                      label={`I checked it against the statement: mark ${monthName(dbDay(d.month))} reconciled`}
                    />
                  ) : (
                    <p>
                      {d.bucket === "fund"
                        ? "A Fund board member checks the Fund's books."
                        : "Your role doesn't check bank statements."}
                    </p>
                  )}
                </Card>
              );
            })}
          </ul>
        )}
      </section>

      {enters ? (
        <section aria-labelledby="prepare-heading" className="flex flex-col gap-4">
          <h2 id="prepare-heading" className="text-2xl font-bold">
            Prepare a bank check
          </h2>
          <form method="get" className="flex flex-wrap items-end gap-4">
            <SelectField
              name="bucket"
              label="Books"
              options={BUCKETS.map((b) => ({ value: b, label: BUCKET_LABELS[b] }))}
              defaultValue={bucket ?? "campaign"}
            />
            <SelectField
              name="month"
              label="Month"
              options={recentEndedMonths(today, 18).map((m) => ({ value: m, label: monthName(m) }))}
              defaultValue={month?.slice(0, 7)}
            />
            <Button type="submit" variant="secondary">
              Show the book balance
            </Button>
          </form>
          {alreadyChecked ? (
            <p>That month is already checked for these books.</p>
          ) : bucket && month && bookCents !== null ? (
            <>
              {pendingCount ? (
                <Banner
                  variant="warning"
                  title={`${pendingCount} entries up to that month are still waiting for approval.`}
                >
                  The book balance counts approved entries only. Get them approved first, or explain
                  the difference.
                </Banner>
              ) : null}
              <PrepareForm bucket={bucket} month={month.slice(0, 7)} bookCents={bookCents} />
            </>
          ) : null}
        </section>
      ) : null}

      <section aria-labelledby="checked-heading" className="flex flex-col gap-3">
        <h2 id="checked-heading" className="text-2xl font-bold">
          Checked months
        </h2>
        {checked.length === 0 ? (
          <p className="text-ink-muted">No months checked yet.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {checked.map((c) => (
              <li key={c.id}>
                <CompletedIcon size={16} className="mr-1 inline-block align-[-0.15em]" />
                <strong>
                  {BUCKET_LABELS[c.bucket]}: {monthName(dbDay(c.month))}
                </strong>{" "}
                · difference {formatEcCents(c.differenceCents)} · prepared by{" "}
                {c.preparedBy.displayName}, checked by {c.checkedBy.displayName}
                {c.explanation ? <span className="block text-sm">{c.explanation}</span> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
