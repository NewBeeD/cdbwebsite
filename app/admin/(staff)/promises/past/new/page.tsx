import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/ui";
import { requireStaff } from "@/lib/auth/staff";
import { sourceDocumentOptions } from "@/lib/promises.server";
import { PastPromiseForm } from "../../promise-form";

export const metadata: Metadata = { title: "Add to the record" };

export default async function NewPastPromisePage() {
  await requireStaff("promises");
  const documents = await sourceDocumentOptions();
  return (
    <main className="flex flex-col gap-6">
      <Breadcrumbs
        items={[
          { href: "/admin/promises", label: "Promises" },
          { href: "/admin/promises/past", label: "Past government promises" },
          { label: "Add" },
        ]}
      />
      <h1 className="text-3xl font-bold">Add to the record</h1>
      <PastPromiseForm
        initial={{
          title: "",
          saidBy: "",
          saidOn: "",
          villages: [],
          sourceUrl: null,
          sourceDocumentId: null,
          sourceLabel: "",
          note: null,
        }}
        documents={documents}
      />
    </main>
  );
}
