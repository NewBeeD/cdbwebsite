import type { Metadata } from "next";
import NextLink from "next/link";
import { Banner, ButtonLink, Card, EmptyState, SampleTag, StatusBadge } from "@/components/ui";
import { canManageContent } from "@/lib/auth/roles";
import { requireStaff } from "@/lib/auth/staff";
import { getProjectList } from "@/lib/content-admin.server";
import { placeLabel, toDesignStatus } from "@/lib/places";

export const metadata: Metadata = { title: "Projects" };

/**
 * Every project (an editor) or the projects you lead (a project lead). Progress is never
 * typed in: it comes from the milestones ticked on each project's page.
 */
export default async function ProjectsAdminPage({ searchParams }: PageProps<"/admin/projects">) {
  const staff = await requireStaff("projects");
  const [projects, params] = await Promise.all([getProjectList(staff), searchParams]);
  const editor = canManageContent(staff.roles);

  return (
    <main className="flex flex-col gap-6">
      {params.denied === "edit" ? (
        <Banner variant="warning" title="Changing project details isn't part of your role.">
          You can tick milestones, add photos and post news for the projects you lead.
        </Banner>
      ) : null}
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-bold">Projects</h1>
        <p className="max-w-[65ch] text-ink-muted">
          {editor
            ? "Every project on the tracker. Open one to change its details, tick milestones, record advocacy actions and add photos."
            : "The projects you lead. Open one to tick milestones and add photos; post news about it under News and events."}
        </p>
        {editor ? (
          <ButtonLink href="/admin/projects/new" className="self-start">
            Add a project
          </ButtonLink>
        ) : null}
      </header>

      {projects.length === 0 ? (
        <EmptyState title={editor ? "No projects yet" : "No projects to show"}>
          {editor
            ? "Add the first project. It shows on the tracker straight away."
            : "Ask the admin or an editor to make you the lead of your project."}
        </EmptyState>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {projects.map((p) => {
            const done = p.milestones.filter((m) => m.done).length;
            return (
              <Card as="li" key={p.id} className="flex flex-col gap-2">
                <h2 className="text-lg font-bold">
                  <NextLink
                    href={`/admin/projects/${p.slug}`}
                    className="underline underline-offset-4"
                  >
                    {p.name}
                  </NextLink>{" "}
                  {p.isSample ? <SampleTag /> : null}
                </h2>
                <StatusBadge status={toDesignStatus(p.status)} />
                <p className="text-sm text-ink-muted">{placeLabel(p.villages)}</p>
                <p className="text-sm">
                  {p.status === "advocating"
                    ? `${p._count.advocacyActions} advocacy actions`
                    : p.milestones.length
                      ? `${done} of ${p.milestones.length} milestones done`
                      : "No milestones yet"}
                  {p.lead ? ` · Lead: ${p.lead.displayName}` : ""}
                </p>
              </Card>
            );
          })}
        </ul>
      )}
    </main>
  );
}
