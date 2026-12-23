import type { Metadata } from "next";
import NextLink from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  Banner,
  Breadcrumbs,
  ButtonLink,
  Link,
  ProgressBar,
  SampleTag,
  StatusBadge,
  Tag,
} from "@/components/ui";
import { PLANS } from "@/content/manifesto";
import { canEditProjectWork, canManageContent } from "@/lib/auth/roles";
import { requireStaff } from "@/lib/auth/staff";
import { ADVOCACY_LABELS, projectStatusLabel } from "@/lib/content-admin";
import { getLeadOptions, getPhotoConsents, getProjectAdmin } from "@/lib/content-admin.server";
import { dbDay, formatDate } from "@/lib/dates";
import { centsToInput, dominicaToday } from "@/lib/money-entry";
import { placeLabel, toDesignStatus } from "@/lib/places";
import { explainProgress } from "@/lib/progress";
import type { ConsentOption } from "../../_components/form-bits";
import { Notice } from "../../_components/notice";
import { PhotoAdminList, type AdminPhoto } from "../../_components/photo-admin";
import { ProjectForm } from "../_components/project-form";
import {
  AddAdvocacyForm,
  AddMilestoneForm,
  AddProjectPhotoForm,
  AdvocacyControls,
  MilestoneControls,
} from "../_components/work-forms";

export const metadata: Metadata = { title: "Project" };

const maybeDay = (d: Date | null) => (d ? dbDay(d) : null);

export default async function ProjectAdminPage({
  params,
  searchParams,
}: PageProps<"/admin/projects/[slug]">) {
  const staff = await requireStaff("projects");
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const project = await getProjectAdmin(slug);
  if (!project) notFound();
  if (!canEditProjectWork(staff, project)) redirect("/admin/projects?denied=edit");
  const editor = canManageContent(staff.roles);
  const today = dominicaToday();
  const [leads, consentRows] = await Promise.all([
    editor ? getLeadOptions(project.leadId) : Promise.resolve([]),
    getPhotoConsents(today),
  ]);
  const consents: ConsentOption[] = consentRows.map((c) => ({ ...c, givenOn: dbDay(c.givenOn) }));
  const photos: AdminPhoto[] = project.documents
    .filter((d) => !d.updateId)
    .map((d) => ({
      id: d.id,
      caption: d.caption,
      stage: d.photoStage,
      takenOn: maybeDay(d.takenOn),
      isPublic: d.isPublic,
      showsPeople: d.showsPeople,
      consentName: d.photoConsent?.subjectName ?? null,
      consentWithdrawn: Boolean(d.photoConsent?.withdrawnOn),
    }));
  const advocating = project.status === "advocating" || project.advocacyActions.length > 0;

  return (
    <main className="flex flex-col gap-10">
      <div className="flex flex-col gap-3">
        <Breadcrumbs
          items={[{ href: "/admin/projects", label: "Projects" }, { label: project.name }]}
        />
        {query.saved ? <Banner variant="success" title="Project saved." /> : null}
        <Notice code={query.notice} />
        <h1 className="text-3xl font-bold">
          {project.name} {project.isSample ? <SampleTag /> : null}
        </h1>
        <StatusBadge
          status={toDesignStatus(project.status)}
          reason={project.holdReason ?? undefined}
        />
        <p className="text-ink-muted">{placeLabel(project.villages, project.place)}</p>
        <p>
          <Link href={`/projects/${project.slug}`}>See the public page</Link>
        </p>
      </div>

      <section aria-labelledby="milestones-heading" className="flex flex-col gap-4">
        <h2 id="milestones-heading" className="text-2xl font-bold">
          Milestones
        </h2>
        <p className="max-w-[65ch] text-ink-muted">
          The progress bar is worked out from these: tick each one done when it is finished, with
          the day and a photo as proof.
          {project.status === "advocating"
            ? " This project is Advocating, so the public page shows the actions taken instead of a bar."
            : ""}
        </p>
        {project.milestones.length ? (
          <>
            <ProgressBar milestones={project.milestones} label="Progress" />
            <p className="text-sm" data-testid="progress-explained">
              {explainProgress(project.milestones)}
            </p>
            <ol className="flex flex-col gap-3">
              {project.milestones.map((m, i) => (
                <li
                  key={m.id}
                  className="flex flex-col gap-2 rounded-md border-2 border-rule-soft p-4"
                >
                  <p className="font-bold">
                    {i + 1}. {m.title} {m.weight !== null ? <Tag>Weight {m.weight}</Tag> : null}
                  </p>
                  <p className="text-sm">
                    {m.done && m.doneOn ? `Done ${formatDate(dbDay(m.doneOn))}` : "Not done yet"}
                    {m.note ? ` · ${m.note}` : ""}
                  </p>
                  {m.proofPhoto ? (
                    <p className="text-sm">
                      Proof photo:{" "}
                      <NextLink href={`/admin/files/${m.proofPhoto.id}`} className="underline">
                        see it
                      </NextLink>{" "}
                      ({m.proofPhoto.isPublic ? "public" : "private"})
                    </p>
                  ) : null}
                  <MilestoneControls
                    m={{
                      id: m.id,
                      title: m.title,
                      weight: m.weight,
                      done: m.done,
                      doneOn: maybeDay(m.doneOn),
                      note: m.note,
                      proofPhotoId: m.proofPhoto?.id ?? null,
                    }}
                    first={i === 0}
                    last={i === project.milestones.length - 1}
                    consents={consents}
                    today={today}
                  />
                </li>
              ))}
            </ol>
          </>
        ) : (
          <p className="text-ink-muted">No milestones yet. Add the first one below.</p>
        )}
        <div className="rounded-md border-2 border-rule-soft p-4">
          <AddMilestoneForm projectId={project.id} />
        </div>
      </section>

      {advocating || editor ? (
        <section aria-labelledby="advocacy-heading" className="flex flex-col gap-4">
          <h2 id="advocacy-heading" className="text-2xl font-bold">
            Advocacy actions
          </h2>
          <p className="max-w-[65ch] text-ink-muted">
            For work only government can deliver: every letter, meeting, petition and follow-up,
            with the reply. The public page shows the count and the latest one.
          </p>
          {project.advocacyActions.length ? (
            <ol className="flex flex-col gap-3">
              {project.advocacyActions.map((a) => (
                <li
                  key={a.id}
                  className="flex flex-col gap-1 rounded-md border-2 border-rule-soft p-4"
                >
                  <p className="font-bold">
                    {ADVOCACY_LABELS[a.type]} to {a.sentTo}, {formatDate(dbDay(a.takenOn))}
                  </p>
                  <p>{a.summary}</p>
                  <p className="text-sm">
                    {a.response
                      ? `Reply${a.responseOn ? ` (${formatDate(dbDay(a.responseOn))})` : ""}: ${a.response}`
                      : "No reply yet."}
                  </p>
                  {a.attachment ? (
                    <p className="text-sm">
                      Letter:{" "}
                      <NextLink href={`/admin/files/${a.attachment.id}`} className="underline">
                        {a.attachment.title}
                      </NextLink>{" "}
                      ({a.attachment.isPublic ? "public" : "private"})
                    </p>
                  ) : null}
                  {editor ? (
                    <AdvocacyControls
                      actionId={a.id}
                      hasReply={Boolean(a.response)}
                      today={today}
                    />
                  ) : null}
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-ink-muted">No actions recorded yet.</p>
          )}
          {editor ? (
            <details className="rounded-md border-2 border-rule-soft p-4">
              <summary className="inline-flex min-h-11 cursor-pointer items-center font-bold">
                Record an advocacy action
              </summary>
              <div className="mt-3">
                <AddAdvocacyForm projectId={project.id} today={today} />
              </div>
            </details>
          ) : null}
        </section>
      ) : null}

      <section aria-labelledby="photos-heading" className="flex flex-col gap-4">
        <h2 id="photos-heading" className="text-2xl font-bold">
          Photos
        </h2>
        <p className="max-w-[65ch] text-ink-muted">
          Before, during and after. A photo with people in it goes public only with their permission
          on record (a parent&apos;s for a child).
        </p>
        <PhotoAdminList
          photos={photos}
          consents={consents}
          today={today}
          returnTo={`/admin/projects/${project.slug}`}
        />
        <details className="rounded-md border-2 border-rule-soft p-4">
          <summary className="inline-flex min-h-11 cursor-pointer items-center font-bold">
            Add a photo
          </summary>
          <div className="mt-3">
            <AddProjectPhotoForm projectId={project.id} consents={consents} today={today} />
          </div>
        </details>
      </section>

      <section aria-labelledby="posts-heading" className="flex flex-col gap-3">
        <h2 id="posts-heading" className="text-2xl font-bold">
          News posts about this project
        </h2>
        {project.updates.length ? (
          <ul className="flex flex-col gap-1">
            {project.updates.map((u) => (
              <li key={u.id}>
                <NextLink
                  href={`/admin/content/updates/${u.id}`}
                  className="underline underline-offset-4"
                >
                  {u.title}
                </NextLink>{" "}
                <Tag>{u.status === "published" ? "Published" : "Draft"}</Tag>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-ink-muted">None yet.</p>
        )}
        <ButtonLink
          href={`/admin/content/updates/new?project=${project.id}`}
          variant="secondary"
          className="self-start"
        >
          Write a post about this project
        </ButtonLink>
      </section>

      {editor ? (
        <section aria-labelledby="details-heading" className="flex flex-col gap-4">
          <h2 id="details-heading" className="text-2xl font-bold">
            Project details
          </h2>
          <ProjectForm
            initial={{
              id: project.id,
              name: project.name,
              slug: project.slug,
              villages: project.villages,
              place: project.place,
              planSlug: project.planSlug,
              status: project.status,
              holdReason: project.holdReason,
              summary: project.summary,
              problem: project.problem,
              beneficiaries: project.beneficiaries,
              budget: project.budgetCents === null ? "" : centsToInput(project.budgetCents),
              bucket: project.bucket,
              startOn: maybeDay(project.startOn),
              expectedFinishOn: maybeDay(project.expectedFinishOn),
              finishedOn: maybeDay(project.finishedOn),
              leadId: project.leadId,
              isSample: project.isSample,
            }}
            plans={PLANS.map((p) => ({ slug: p.slug, title: p.title }))}
            leads={leads}
          />
        </section>
      ) : (
        <section aria-labelledby="details-heading" className="flex flex-col gap-2">
          <h2 id="details-heading" className="text-2xl font-bold">
            Project details
          </h2>
          <p>Status: {projectStatusLabel(project.status)}</p>
          <p className="max-w-[65ch]">{project.summary}</p>
          <p className="text-sm text-ink-muted">
            An editor or the admin changes these details. Ask them if something is wrong.
          </p>
        </section>
      )}
    </main>
  );
}
