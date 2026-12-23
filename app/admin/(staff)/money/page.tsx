import type { Metadata } from "next";
import NextLink from "next/link";
import { Banner, ButtonLink, Card } from "@/components/ui";
import { canEnterMoney, hasAnyRole, MONEY_APPROVER_ROLES } from "@/lib/auth/roles";
import { requireStaff } from "@/lib/auth/staff";
import { getMoneyOverview } from "@/lib/money-admin.server";
import { EntryTable } from "./_components/entry-bits";
import { ApproveReceiptButton } from "./_components/entry-actions";

export const metadata: Metadata = { title: "Money" };

/**
 * The money section's front page: what waits for this person's approval, what they entered
 * that waits for someone else, and the latest approved entries. Nothing here edits an
 * entry: mistakes are fixed with a correction from the entry's own page.
 */
export default async function MoneyPage({ searchParams }: PageProps<"/admin/money">) {
  const staff = await requireStaff("money");
  const [overview, params] = await Promise.all([getMoneyOverview(staff), searchParams]);
  const enters = canEnterMoney(staff.roles);
  const approves = hasAnyRole(staff.roles, MONEY_APPROVER_ROLES);

  return (
    <main className="flex flex-col gap-8">
      {params.denied === "entry" ? (
        <Banner variant="warning" title="Adding money entries isn't part of your role.">
          The treasurer or the admin adds entries. You can approve entries made by others.
        </Banner>
      ) : null}

      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-bold">Money</h1>
        <p className="max-w-[65ch] text-ink-muted">
          Every entry starts as waiting for approval, and a second person approves it. Nobody
          approves their own. Nothing is ever edited or deleted: a mistake is fixed with a
          correction entry, and both stay on the public page.
        </p>
        <div className="flex flex-wrap gap-3">
          {enters ? <ButtonLink href="/admin/money/new">Add money in or out</ButtonLink> : null}
          <ButtonLink href="/admin/money/reconcile" variant="secondary">
            Bank checks
          </ButtonLink>
          {enters ? (
            <ButtonLink href="/admin/money/import" variant="secondary">
              Import a spreadsheet
            </ButtonLink>
          ) : null}
        </div>
      </header>

      {approves ? (
        <section aria-labelledby="approve-heading" className="flex flex-col gap-3">
          <h2 id="approve-heading" className="text-2xl font-bold">
            Waiting for your approval
          </h2>
          <EntryTable
            caption={`Entries you can approve (${overview.toApprove.length})`}
            rows={overview.toApprove}
            empty="Nothing is waiting for your approval."
          />
          {overview.toApprove.length ? (
            <p className="text-sm text-ink-muted">
              Open an entry to check it and its receipt, then approve it.
            </p>
          ) : null}
        </section>
      ) : null}

      {overview.receiptsToApprove.length ? (
        <section aria-labelledby="receipts-heading" className="flex flex-col gap-3">
          <h2 id="receipts-heading" className="text-2xl font-bold">
            Receipts to check
          </h2>
          <p className="max-w-[65ch] text-ink-muted">
            Receipts added after their entry was approved. Check the black boxes cover every private
            detail before the copy goes public.
          </p>
          <ul className="flex flex-col gap-3">
            {overview.receiptsToApprove.map((r) => (
              <Card as="li" key={r.id} className="flex flex-col gap-2">
                <NextLink href={`/admin/money/entries/${r.entryNumber}`} className="font-semibold">
                  Entry #{r.entryNumber}: {r.description}
                </NextLink>
                <ApproveReceiptButton documentId={r.id} />
              </Card>
            ))}
          </ul>
        </section>
      ) : null}

      {enters ? (
        <section aria-labelledby="mine-heading" className="flex flex-col gap-3">
          <h2 id="mine-heading" className="text-2xl font-bold">
            Your entries, waiting for someone else
          </h2>
          <EntryTable
            caption={`Your entries waiting (${overview.mineWaiting.length})`}
            rows={overview.mineWaiting}
            empty="None of your entries are waiting."
          />
        </section>
      ) : null}

      {overview.othersWaiting.length ? (
        <section aria-labelledby="others-heading" className="flex flex-col gap-3">
          <h2 id="others-heading" className="text-2xl font-bold">
            Waiting for another approver
          </h2>
          <EntryTable
            caption={`Waiting for someone with the right role (${overview.othersWaiting.length})`}
            rows={overview.othersWaiting}
          />
        </section>
      ) : null}

      <section aria-labelledby="recent-heading" className="flex flex-col gap-3">
        <h2 id="recent-heading" className="text-2xl font-bold">
          Latest approved entries
        </h2>
        <EntryTable
          caption="The 25 newest approved entries"
          rows={overview.recent}
          empty="No approved entries yet."
        />
        <p>
          <NextLink href="/every-dollar">See them as the public does, on Every Dollar</NextLink>
        </p>
      </section>
    </main>
  );
}
