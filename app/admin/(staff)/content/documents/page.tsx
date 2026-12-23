import type { Metadata } from "next";
import NextLink from "next/link";
import { redirect } from "next/navigation";
import { Breadcrumbs, EmptyState, Tag } from "@/components/ui";
import { canManageContent } from "@/lib/auth/roles";
import { requireStaff } from "@/lib/auth/staff";
import { FILE_KIND_LABELS, type FileKind } from "@/lib/content-admin";
import { getDocumentList, getEditableProjects } from "@/lib/content-admin.server";
import { formatDate } from "@/lib/dates";
import { deleteDocument, publishDocument, unpublishDocument } from "../actions";
import { ActionButton, DeleteForm } from "../../_components/form-bits";
import { Notice } from "../../_components/notice";
import { UploadFileForm } from "../_components/content-forms";

export const metadata: Metadata = { title: "Documents" };

/**
 * Every file that isn't a money file: PDFs uploaded here, advocacy letters, and photos (which
 * are published from their project or post, where the consent check is). Money files
 * (receipts, bank statements) live in the money section and never appear here.
 */
export default async function DocumentsAdminPage({
  searchParams,
}: PageProps<"/admin/content/documents">) {
  const staff = await requireStaff("content");
  const query = await searchParams;
  if (!canManageContent(staff.roles)) redirect("/admin/content?denied=edit");
  const [docs, projects] = await Promise.all([getDocumentList(), getEditableProjects(staff)]);

  return (
    <main className="flex flex-col gap-8">
      <Breadcrumbs
        items={[{ href: "/admin/content", label: "News and events" }, { label: "Documents" }]}
      />
      <Notice code={query.notice} />
      <header>
        <h1 className="text-3xl font-bold">Documents</h1>
        <p className="mt-1 max-w-[65ch] text-ink-muted">
          A public file has a link anyone can open (<code>/files/…</code>), checked on every visit.
          Private files are seen only by staff.
        </p>
      </header>

      <section
        aria-labelledby="upload-heading"
        className="flex flex-col gap-3 rounded-md border-2 border-rule-soft p-4"
      >
        <h2 id="upload-heading" className="text-xl font-bold">
          Upload a PDF
        </h2>
        <UploadFileForm projects={projects} />
      </section>

      <section aria-labelledby="list-heading" className="flex flex-col gap-3">
        <h2 id="list-heading" className="text-2xl font-bold">
          All files ({docs.length})
        </h2>
        {docs.length === 0 ? (
          <EmptyState title="No files yet">Upload the first one above.</EmptyState>
        ) : (
          <ul className="flex flex-col divide-y-2 divide-rule-soft">
            {docs.map((d) => {
              const isPhoto = d.kind === "photo";
              return (
                <li key={d.id} className="flex flex-col gap-2 py-3">
                  <p className="font-bold">
                    <NextLink
                      href={`/admin/files/${d.id}`}
                      className="underline underline-offset-4"
                    >
                      {d.title}
                    </NextLink>
                  </p>
                  <p className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
                    <Tag>{d.isPublic ? "Public" : "Private"}</Tag>
                    <Tag>
                      {isPhoto ? "Photo" : (FILE_KIND_LABELS[d.kind as FileKind] ?? d.kind)}
                    </Tag>
                    {formatDate(d.createdAt)} · by {d.uploadedBy.displayName}
                    {d.project ? <span>· {d.project.name}</span> : null}
                    {d.update ? <span>· post “{d.update.title}”</span> : null}
                    {isPhoto && d.showsPeople ? (
                      <span>
                        · people shown
                        {d.photoConsent
                          ? `, permission: ${d.photoConsent.subjectName}`
                          : ", no permission yet"}
                      </span>
                    ) : null}
                  </p>
                  {d.isPublic ? (
                    <p className="text-sm">
                      Public link:{" "}
                      <NextLink href={`/files/${d.id}`} className="underline">
                        /files/{d.id}
                      </NextLink>
                    </p>
                  ) : null}
                  <div className="flex flex-col gap-2">
                    {d.isPublic ? (
                      <ActionButton
                        action={unpublishDocument}
                        hidden={{ documentId: d.id, returnTo: "/admin/content/documents" }}
                      >
                        Hide from the website
                      </ActionButton>
                    ) : isPhoto ? (
                      <p className="text-sm">
                        Publish photos from their{" "}
                        {d.update ? (
                          <NextLink
                            href={`/admin/content/updates/${d.update.id}`}
                            className="underline"
                          >
                            post
                          </NextLink>
                        ) : d.project ? (
                          <NextLink
                            href={`/admin/projects/${d.project.slug}`}
                            className="underline"
                          >
                            project
                          </NextLink>
                        ) : (
                          "project or post"
                        )}
                        , where the consent check is.
                      </p>
                    ) : (
                      <ActionButton
                        action={publishDocument}
                        hidden={{ documentId: d.id, returnTo: "/admin/content/documents" }}
                      >
                        Make public
                      </ActionButton>
                    )}
                    <DeleteForm
                      action={deleteDocument}
                      hidden={{ documentId: d.id, returnTo: "/admin/content/documents" }}
                      what="this file"
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
