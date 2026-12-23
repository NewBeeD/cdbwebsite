import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumbs, SampleTag } from "@/components/ui";
import { requireStaff } from "@/lib/auth/staff";
import { isUuid } from "@/lib/content-admin";
import { formatDateTime } from "@/lib/dates";
import { KIND_SECTIONS } from "@/lib/emergency";
import { getEmergencyItemAdmin } from "@/lib/emergency.server";
import { DeleteForm } from "../../_components/form-bits";
import { deleteEmergencyItem } from "../actions";
import { ItemForm } from "../item-form";

export const metadata: Metadata = { title: "Emergency page item" };

export default async function EmergencyItemPage({ params }: PageProps<"/admin/emergency/[id]">) {
  await requireStaff("emergency");
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const item = await getEmergencyItemAdmin(id);
  if (!item) notFound();
  return (
    <main className="flex flex-col gap-6">
      <Breadcrumbs
        items={[{ href: "/admin/emergency", label: "Emergency page" }, { label: item.name }]}
      />
      <header>
        <h1 className="text-3xl font-bold">
          {item.name} {item.isSample ? <SampleTag /> : null}
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          {KIND_SECTIONS[item.kind].one} · changed {formatDateTime(item.updatedAt)}
        </p>
      </header>
      <ItemForm initial={item} />
      <DeleteForm
        action={deleteEmergencyItem}
        hidden={{ itemId: item.id }}
        what="this item"
        warning="It comes off the emergency page at once. The audit log keeps a record."
      />
    </main>
  );
}
