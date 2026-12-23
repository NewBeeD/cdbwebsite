import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Breadcrumbs } from "@/components/ui";
import { canManageContent } from "@/lib/auth/roles";
import { requireStaff } from "@/lib/auth/staff";
import { EventForm } from "../../_components/content-forms";

export const metadata: Metadata = { title: "Add an event" };

export default async function NewEventPage() {
  const staff = await requireStaff("content");
  if (!canManageContent(staff.roles)) redirect("/admin/content?denied=edit");
  return (
    <main className="flex flex-col gap-6">
      <Breadcrumbs
        items={[
          { href: "/admin/content", label: "News and events" },
          { href: "/admin/content/events", label: "Events" },
          { label: "Add an event" },
        ]}
      />
      <h1 className="text-3xl font-bold">Add an event</h1>
      <EventForm initial={null} />
    </main>
  );
}
