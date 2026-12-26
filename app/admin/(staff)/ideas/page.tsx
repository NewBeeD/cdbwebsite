import type { Metadata } from "next";
import { Card, EmptyState, Tag } from "@/components/ui";
import { requireStaff } from "@/lib/auth/staff";
import { getDb } from "@/lib/db";
import { formatDateTime } from "@/lib/dates";
import { IDEA_STATUS_LABELS } from "@/lib/get-involved";
import { getIdeas } from "@/lib/get-involved.server";
import { VILLAGE_LABELS } from "@/lib/places";
import { DeleteForm } from "../_components/form-bits";
import { Notice } from "../_components/notice";
import { deleteIdea } from "./actions";
import { IdeaReviewForm } from "./review-form";

export const metadata: Metadata = { title: "Ideas box" };

/** The ideas box: "What should we fix next?". Private, for the admin and editors. */
export default async function IdeasPage({ searchParams }: PageProps<"/admin/ideas">) {
  await requireStaff("ideas");
  const [ideas, projects, params] = await Promise.all([
    getIdeas(),
    getDb().project.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    searchParams,
  ]);
  const fresh = ideas.filter((i) => i.status === "new").length;

  return (
    <main className="flex flex-col gap-8">
      <Notice code={params.notice} />
      <header>
        <h1 className="text-3xl font-bold">Ideas box</h1>
        <p className="mt-1 max-w-[65ch] text-ink-muted">
          Ideas sent in through the website: &ldquo;What should we fix next?&rdquo;. Private: names
          and numbers are for talking an idea over, never for the website. {fresh} new.
        </p>
      </header>

      {ideas.length === 0 ? (
        <EmptyState title="No ideas yet.">Ideas sent in from the website show here.</EmptyState>
      ) : (
        <ol className="flex flex-col gap-4">
          {ideas.map((i) => (
            <li key={i.id} id={`idea-${i.id}`} className="scroll-mt-4">
              <Card as="article" className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Tag>{IDEA_STATUS_LABELS[i.status]}</Tag>
                  <span className="text-sm text-ink-muted">
                    Sent{" "}
                    <time dateTime={i.createdAt.toISOString()}>{formatDateTime(i.createdAt)}</time>
                    {i.village ? `, for ${VILLAGE_LABELS[i.village]}` : ""}
                  </span>
                </div>
                <p className="max-w-[65ch] text-lg whitespace-pre-line">{i.idea}</p>
                <p className="text-sm">
                  From: {i.name ?? "no name given"}
                  {i.contact ? `, ${i.contact}` : ""}
                </p>
                <IdeaReviewForm
                  id={i.id}
                  status={i.status}
                  staffNote={i.staffNote}
                  projectId={i.project?.id ?? null}
                  projects={projects}
                />
                <DeleteForm
                  action={deleteIdea}
                  hidden={{ ideaId: i.id, returnTo: "/admin/ideas" }}
                  what="this idea"
                  warning="For spam, or someone who asked to be forgotten. It can't be undone."
                />
              </Card>
            </li>
          ))}
        </ol>
      )}
    </main>
  );
}
