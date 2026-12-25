import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumbs, SampleTag } from "@/components/ui";
import { requireStaff } from "@/lib/auth/staff";
import { isUuid } from "@/lib/content-admin";
import { formatDateTime } from "@/lib/dates";
import { getPastPromiseAdmin, sourceDocumentOptions } from "@/lib/promises.server";
import { DeleteForm } from "../../../_components/form-bits";
import { deletePastPromise } from "../../actions";
import { PastPromiseForm } from "../../promise-form";

export const metadata: Metadata = { title: "Past government promise" };

export default async function PastPromiseAdminPage({
  params,
}: PageProps<"/admin/promises/past/[id]">) {
  await requireStaff("promises");
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [entry, documents] = await Promise.all([getPastPromiseAdmin(id), sourceDocumentOptions()]);
  if (!entry) notFound();
  // A document that has since gone private still shows in the list, so the form keeps it.
  const options =
    entry.sourceDocumentId && !documents.some((d) => d.id === entry.sourceDocumentId)
      ? [
          ...documents,
          { id: entry.sourceDocumentId, title: "The document chosen before (no longer public)" },
        ]
      : documents;
  return (
    <main className="flex flex-col gap-6">
      <Breadcrumbs
        items={[
          { href: "/admin/promises", label: "Promises" },
          { href: "/admin/promises/past", label: "Past government promises" },
          { label: entry.title },
        ]}
      />
      <header>
        <h1 className="text-3xl font-bold">
          {entry.title} {entry.isSample ? <SampleTag /> : null}
        </h1>
        <p className="mt-1 text-sm text-ink-muted">Changed {formatDateTime(entry.updatedAt)}</p>
      </header>
      <PastPromiseForm initial={entry} documents={options} />
      <DeleteForm
        action={deletePastPromise}
        hidden={{ pastId: entry.id }}
        what="this entry"
        warning="It comes off the public record at once. The audit log keeps a record."
      />
    </main>
  );
}
