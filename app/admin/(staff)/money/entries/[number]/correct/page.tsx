import type { Metadata } from "next";
import NextLink from "next/link";
import { notFound, redirect } from "next/navigation";
import { Breadcrumbs } from "@/components/ui";
import { canEnterMoney } from "@/lib/auth/roles";
import { requireStaff } from "@/lib/auth/staff";
import { formatEcCents } from "@/lib/money";
import { getEntry } from "@/lib/money-admin.server";
import { dominicaToday } from "@/lib/money-entry";
import { CorrectionForm } from "../../../_components/correction-form";

export const metadata: Metadata = { title: "Correct an entry" };

export default async function CorrectPage({
  params,
}: PageProps<"/admin/money/entries/[number]/correct">) {
  const staff = await requireStaff("money");
  if (!canEnterMoney(staff.roles)) redirect("/admin/money?denied=entry");
  const number = Number((await params).number);
  if (!Number.isSafeInteger(number) || number < 1) notFound();
  const entry = await getEntry(number);
  if (!entry) notFound();
  if (entry.correctionOf) redirect(`/admin/money/entries/${entry.correctionOf.number}/correct`);

  return (
    <main className="flex flex-col gap-6">
      <Breadcrumbs
        items={[
          { href: "/admin/money", label: "Money" },
          { href: `/admin/money/entries/${number}`, label: `Entry #${number}` },
          { href: `/admin/money/entries/${number}/correct`, label: "Correct it" },
        ]}
      />
      <header>
        <h1 className="text-3xl font-bold">Correct entry #{number}</h1>
        <p className="mt-1 max-w-[65ch]">
          {entry.direction === "in" ? "Money in" : "Money out"}: {entry.description} (
          {formatEcCents(entry.amountCents)}).{" "}
          <NextLink href={`/admin/money/entries/${number}`}>Back to the entry</NextLink>
        </p>
        <p className="mt-2 max-w-[65ch] text-ink-muted">
          Entry #{number} stays as it is. The correction is a new entry in the same books, linked to
          it, and both show on the public page. If the books, project or donor were wrong, cancel it
          (enter 0) and add a new, correct entry.
        </p>
      </header>
      <CorrectionForm entryId={entry.id} currentCents={entry.totalCents} today={dominicaToday()} />
    </main>
  );
}
