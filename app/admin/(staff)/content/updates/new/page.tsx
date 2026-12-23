import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/ui";
import { canManageContent } from "@/lib/auth/roles";
import { requireStaff } from "@/lib/auth/staff";
import { isUuid } from "@/lib/content-admin";
import { getEditableProjects } from "@/lib/content-admin.server";
import { UpdateForm } from "../../_components/content-forms";

export const metadata: Metadata = { title: "Write a post" };

export default async function NewUpdatePage({
  searchParams,
}: PageProps<"/admin/content/updates/new">) {
  const staff = await requireStaff("content");
  const [projects, params] = await Promise.all([getEditableProjects(staff), searchParams]);
  const wanted =
    typeof params.project === "string" && isUuid(params.project) ? params.project : null;
  return (
    <main className="flex flex-col gap-6">
      <Breadcrumbs
        items={[
          { href: "/admin/content", label: "News and events" },
          { href: "/admin/content/updates", label: "News posts" },
          { label: "Write a post" },
        ]}
      />
      <h1 className="text-3xl font-bold">Write a post</h1>
      <p className="max-w-[65ch] text-ink-muted">Save it first; then add photos to it.</p>
      <UpdateForm
        initial={null}
        projects={projects}
        defaultProjectId={projects.some((p) => p.id === wanted) ? wanted : null}
        needsProject={!canManageContent(staff.roles)}
      />
    </main>
  );
}
