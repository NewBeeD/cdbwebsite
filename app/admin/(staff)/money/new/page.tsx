import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Breadcrumbs } from "@/components/ui";
import { canEnterMoney } from "@/lib/auth/roles";
import { requireStaff } from "@/lib/auth/staff";
import { getDonorOptions, getProjectOptions } from "@/lib/money-admin.server";
import { dominicaToday } from "@/lib/money-entry";
import { EntryForm } from "../_components/entry-form";

export const metadata: Metadata = { title: "Add money in or out" };

export default async function NewEntryPage() {
  const staff = await requireStaff("money");
  if (!canEnterMoney(staff.roles)) redirect("/admin/money?denied=entry");
  const today = dominicaToday();
  const [projects, donors] = await Promise.all([getProjectOptions(), getDonorOptions(today)]);

  return (
    <main className="flex flex-col gap-6">
      <Breadcrumbs
        items={[
          { href: "/admin/money", label: "Money" },
          { href: "/admin/money/new", label: "Add money in or out" },
        ]}
      />
      <header>
        <h1 className="text-3xl font-bold">Add money in or out</h1>
        <p className="mt-1 max-w-[65ch] text-ink-muted">
          Enter it within 7 days. It waits for a second person to approve it before it shows on the
          public page. Once saved it can&rsquo;t be edited: a mistake is fixed with a correction.
        </p>
      </header>
      <EntryForm projects={projects} donors={donors} today={today} />
    </main>
  );
}
