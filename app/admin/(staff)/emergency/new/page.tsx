import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/ui";
import { requireStaff } from "@/lib/auth/staff";
import { isEmergencyKind, KIND_SECTIONS } from "@/lib/emergency";
import { ItemForm } from "../item-form";

export const metadata: Metadata = { title: "Add to the emergency page" };

export default async function NewEmergencyItemPage({
  searchParams,
}: PageProps<"/admin/emergency/new">) {
  await requireStaff("emergency");
  const raw = (await searchParams).kind;
  const kind = isEmergencyKind(raw) ? raw : "shelter";
  return (
    <main className="flex flex-col gap-6">
      <Breadcrumbs
        items={[{ href: "/admin/emergency", label: "Emergency page" }, { label: "Add" }]}
      />
      <h1 className="text-3xl font-bold">Add {KIND_SECTIONS[kind].one.toLowerCase()}</h1>
      <ItemForm
        initial={{
          kind,
          village: null,
          position: 0,
          name: "",
          details: null,
          phone: null,
          status: null,
        }}
      />
    </main>
  );
}
