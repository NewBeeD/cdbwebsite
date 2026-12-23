import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Breadcrumbs } from "@/components/ui";
import { PLANS } from "@/content/manifesto";
import { canManageContent } from "@/lib/auth/roles";
import { requireStaff } from "@/lib/auth/staff";
import { getLeadOptions } from "@/lib/content-admin.server";
import { ProjectForm } from "../_components/project-form";

export const metadata: Metadata = { title: "Add a project" };

export default async function NewProjectPage() {
  const staff = await requireStaff("projects");
  if (!canManageContent(staff.roles)) redirect("/admin/projects?denied=edit");
  const leads = await getLeadOptions();
  return (
    <main className="flex flex-col gap-6">
      <Breadcrumbs
        items={[{ href: "/admin/projects", label: "Projects" }, { label: "Add a project" }]}
      />
      <h1 className="text-3xl font-bold">Add a project</h1>
      <p className="max-w-[65ch] text-ink-muted">
        It shows on the public tracker as soon as it is saved. Add its milestones next: the progress
        bar is worked out from them.
      </p>
      <ProjectForm
        initial={null}
        plans={PLANS.map((p) => ({ slug: p.slug, title: p.title }))}
        leads={leads}
      />
    </main>
  );
}
