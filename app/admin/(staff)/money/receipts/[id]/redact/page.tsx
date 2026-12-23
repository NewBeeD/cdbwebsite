import type { Metadata } from "next";
import NextLink from "next/link";
import { notFound, redirect } from "next/navigation";
import { Banner, Breadcrumbs } from "@/components/ui";
import { canEnterMoney } from "@/lib/auth/roles";
import { requireStaff } from "@/lib/auth/staff";
import { getDb } from "@/lib/db";
import { RedactionTool } from "../../../_components/redaction-tool";

export const metadata: Metadata = { title: "Redact a receipt" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function RedactPage({
  params,
}: PageProps<"/admin/money/receipts/[id]/redact">) {
  const staff = await requireStaff("money");
  if (!canEnterMoney(staff.roles)) redirect("/admin/money?denied=entry");
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const original = await getDb().document.findUnique({
    where: { id },
    select: {
      id: true,
      kind: true,
      redactedFromId: true,
      transaction: { select: { number: true, description: true } },
      redactions: { select: { approvedById: true } },
    },
  });
  if (
    !original ||
    original.kind !== "receipt" ||
    original.redactedFromId ||
    !original.transaction
  ) {
    notFound();
  }
  const number = original.transaction.number;
  const locked = original.redactions.some((r) => r.approvedById);

  return (
    <main className="flex flex-col gap-6">
      <Breadcrumbs
        items={[
          { href: "/admin/money", label: "Money" },
          { href: `/admin/money/entries/${number}`, label: `Entry #${number}` },
          { href: `/admin/money/receipts/${id}/redact`, label: "Redact the receipt" },
        ]}
      />
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">Redact the receipt for entry #{number}</h1>
        <p className="max-w-[65ch]">{original.transaction.description}</p>
        <div className="max-w-[65ch] text-ink-muted">
          <p>Cover with a black box:</p>
          <ul className="list-disc pl-6">
            <li>bank account and card numbers</li>
            <li>ID, passport and social security numbers</li>
            <li>personal phone numbers and home addresses</li>
            <li>signatures</li>
          </ul>
          <p className="mt-2">
            The original stays private and is never shown in public. The redacted copy goes public
            only when a second person approves the entry.
          </p>
        </div>
      </header>
      {locked ? (
        <Banner variant="info" title="This receipt's redacted copy is already public.">
          It can&rsquo;t be redone.{" "}
          <NextLink href={`/admin/money/entries/${number}`}>Back to the entry</NextLink>
        </Banner>
      ) : (
        <RedactionTool originalId={original.id} imageUrl={`/admin/files/${original.id}`} />
      )}
    </main>
  );
}
