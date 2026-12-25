import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Banner, Breadcrumbs, Link, Tag } from "@/components/ui";
import { canEditProjectWork, canManageContent } from "@/lib/auth/roles";
import { requireStaff } from "@/lib/auth/staff";
import { isUuid } from "@/lib/content-admin";
import { getEditableProjects, getPhotoConsents, getUpdateAdmin } from "@/lib/content-admin.server";
import { dbDay, formatDate } from "@/lib/dates";
import { dominicaToday } from "@/lib/money-entry";
import { deleteUpdate } from "../../actions";
import { DeleteForm } from "../../../_components/form-bits";
import { Notice } from "../../../_components/notice";
import { PhotoAdminList } from "../../../_components/photo-admin";
import { AddUpdatePhotoForm, UpdateForm } from "../../_components/content-forms";

export const metadata: Metadata = { title: "News post" };

export default async function UpdateAdminPage({
  params,
  searchParams,
}: PageProps<"/admin/content/updates/[id]">) {
  const staff = await requireStaff("content");
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!isUuid(id)) notFound();
  const update = await getUpdateAdmin(id);
  if (!update) notFound();
  if (!canEditProjectWork(staff, update.project)) redirect("/admin/content/updates");
  const today = dominicaToday();
  const [projects, consentRows] = await Promise.all([
    getEditableProjects(staff),
    getPhotoConsents(today),
  ]);
  const consents = consentRows.map((c) => ({ ...c, givenOn: dbDay(c.givenOn) }));
  const published = update.status === "published";
  const hiddenPeople = update.photos.filter((p) => p.showsPeople && !p.isPublic).length;

  return (
    <main className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <Breadcrumbs
          items={[
            { href: "/admin/content", label: "News and events" },
            { href: "/admin/content/updates", label: "News posts" },
            { label: update.title },
          ]}
        />
        {query.saved === "published" ? (
          <Banner variant="success" title="Published. It shows on the website now." />
        ) : query.saved === "draft" ? (
          <Banner variant="success" title="Saved as a draft. Add photos, then publish it." />
        ) : null}
        <Notice code={query.notice} />
        <h1 className="text-3xl font-bold">{update.title}</h1>
        <p className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
          <Tag>{published ? "Published" : "Draft"}</Tag>
          {published && update.publishedAt ? `Published ${formatDate(update.publishedAt)}` : null}
          <span>· by {update.author.displayName}</span>
        </p>
        {published && update.project ? (
          <p>
            <Link href={`/projects/${update.project.slug}#updates`}>
              See it on the project page
            </Link>
          </p>
        ) : null}
      </div>

      <UpdateForm
        initial={{
          id: update.id,
          title: update.title,
          body: update.body,
          projectId: update.projectId,
          villages: update.villages,
          videoUrl: update.videoUrl,
          published,
          isSample: update.isSample,
        }}
        projects={projects}
        needsProject={!canManageContent(staff.roles)}
      />

      <section aria-labelledby="photos-heading" className="flex flex-col gap-4">
        <h2 id="photos-heading" className="text-2xl font-bold">
          Photos with this post
        </h2>
        <p className="max-w-[65ch] text-ink-muted">
          Public photos show under the post once it is published. A photo with people in it goes
          public only with their permission on record (a parent&apos;s for a child).
        </p>
        {hiddenPeople ? (
          <Banner
            variant="warning"
            title={`${hiddenPeople} photo${hiddenPeople === 1 ? "" : "s"} of people kept private.`}
          >
            They stay off the website until their permission is recorded. Use “Show on the website”
            on each one to do the consent check.
          </Banner>
        ) : null}
        <PhotoAdminList
          photos={update.photos.map((p) => ({
            id: p.id,
            caption: p.caption,
            stage: null,
            takenOn: p.takenOn ? dbDay(p.takenOn) : null,
            isPublic: p.isPublic,
            showsPeople: p.showsPeople,
            consentName: p.photoConsent?.subjectName ?? null,
            consentWithdrawn: Boolean(p.photoConsent?.withdrawnOn),
          }))}
          consents={consents}
          today={today}
          returnTo={`/admin/content/updates/${update.id}`}
        />
        <details className="rounded-md border-2 border-rule-soft p-4">
          <summary className="inline-flex min-h-11 cursor-pointer items-center font-bold">
            Add a photo
          </summary>
          <div className="mt-3">
            <AddUpdatePhotoForm updateId={update.id} consents={consents} today={today} />
          </div>
        </details>
      </section>

      <DeleteForm
        action={deleteUpdate}
        hidden={{ updateId: update.id }}
        what="this post"
        warning="The post and its photos are removed from the website and from storage. This can't be undone."
      />
    </main>
  );
}
