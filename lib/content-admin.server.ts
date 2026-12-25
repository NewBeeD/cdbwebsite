import "server-only";
import { randomUUID } from "node:crypto";
import { canEditProjectWork, canManageContent } from "./auth/roles";
import type { Staff } from "./auth/staff";
import type {
  AdvocacyInput,
  AuditFilters,
  EventInput,
  FileInput,
  MilestoneDoneInput,
  MilestoneInput,
  PhotoConsentChoice,
  PhotoInput,
  ProjectInput,
  SettingsInput,
  UpdateInput,
} from "./content-admin";
import { AUDIT_PAGE_SIZE, auditRange, slugify } from "./content-admin";
import { getDb, withActor, type DbTx } from "./db";
import { removeFiles, uploadFile, uploadPhoto } from "./files.server";
import type { CleanImage } from "./upload-images";

// The content admin's reads and writes (Prompt 4.2). Every write runs through withActor, so
// the audit log names the person, and the database checks who may change what again
// (prisma/migrations/*_content_admin). Callers have passed requireStaff() for the section
// and checked canManageContent / canEditProjectWork for the thing being changed.

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const maybeDay = (iso: string | null) => (iso ? day(iso) : null);

/** Today in Dominica as a DATE value, to compare with DATE columns. */
function todayDate(today: string): Date {
  return day(today);
}

// ---------------------------------------------------------------------------
// Refusals in plain words
// ---------------------------------------------------------------------------

const OUR_MESSAGES = [
  /Only an admin or editor can change [^."\n]+/,
  /Project leads can only change their own projects/,
  /Only an admin can change site settings/,
  /A milestone's proof must be [^."\n]+/,
  /A project's books can't change [^."\n]+/,
];

/** The reason a write was refused, if it is one we can show as it is, else null. */
export function contentRefusal(error: unknown): string | null {
  const parts: string[] = [];
  let e: unknown = error;
  for (let i = 0; e && i < 5; i++) {
    if (e instanceof Error) parts.push(e.message);
    const meta = (e as { meta?: unknown }).meta;
    if (meta) parts.push(JSON.stringify(meta));
    e = (e as { cause?: unknown }).cause;
  }
  const text = parts.join(" ");
  for (const pattern of OUR_MESSAGES) {
    const m = pattern.exec(text);
    if (m) return `${m[0].trim()}.`;
  }
  if (/photo_consent_id must point|documents_people_photos_need_consent/.test(text)) {
    return "That permission has been withdrawn or isn't a photo permission. Choose another, or record a new one.";
  }
  if ((error as { code?: string }).code === "P2002" || /Unique constraint/.test(text)) {
    return "That web address is already used. Change the short name (slug) and try again.";
  }
  return null;
}

/** Thrown when the thing to change is missing or belongs to someone else. */
export class NotYours extends Error {
  constructor(message = "That isn't one of your projects, or it no longer exists.") {
    super(message);
  }
}

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

/** Projects this person may work on: every project for editors, their own for a lead. */
function projectScope(staff: Staff) {
  return canManageContent(staff.roles) ? {} : { leadId: staff.id };
}

export async function getProjectList(staff: Staff) {
  return getDb().project.findMany({
    where: projectScope(staff),
    orderBy: [{ name: "asc" }],
    select: {
      id: true,
      slug: true,
      name: true,
      status: true,
      villages: true,
      isSample: true,
      updatedAt: true,
      lead: { select: { displayName: true } },
      milestones: { select: { done: true } },
      _count: { select: { advocacyActions: true } },
    },
  });
}

export type ProjectOptionRow = { id: string; name: string; leadId: string | null };

/** Projects this person may tag a post or file with. */
export async function getEditableProjects(staff: Staff): Promise<ProjectOptionRow[]> {
  return getDb().project.findMany({
    where: projectScope(staff),
    orderBy: { name: "asc" },
    select: { id: true, name: true, leadId: true },
  });
}

/** Active staff with the project lead role (and whoever leads now, even if switched off). */
export async function getLeadOptions(currentLeadId: string | null = null) {
  return getDb().user.findMany({
    where: {
      OR: [
        { active: true, roles: { has: "project_lead" } },
        ...(currentLeadId ? [{ id: currentLeadId }] : []),
      ],
    },
    orderBy: { displayName: "asc" },
    select: { id: true, displayName: true, active: true },
  });
}

const photoSelect = {
  id: true,
  title: true,
  caption: true,
  photoStage: true,
  takenOn: true,
  isPublic: true,
  showsPeople: true,
  updateId: true,
  createdAt: true,
  photoConsent: { select: { subjectName: true, withdrawnOn: true } },
} as const;

export async function getProjectAdmin(slug: string) {
  return getDb().project.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      name: true,
      villages: true,
      place: true,
      planSlug: true,
      status: true,
      holdReason: true,
      summary: true,
      problem: true,
      beneficiaries: true,
      budgetCents: true,
      bucket: true,
      startOn: true,
      expectedFinishOn: true,
      finishedOn: true,
      leadId: true,
      isSample: true,
      updatedAt: true,
      milestones: {
        orderBy: { position: "asc" },
        select: {
          id: true,
          position: true,
          title: true,
          weight: true,
          done: true,
          doneOn: true,
          note: true,
          proofPhoto: { select: { id: true, isPublic: true, caption: true } },
        },
      },
      advocacyActions: {
        orderBy: { takenOn: "desc" },
        select: {
          id: true,
          takenOn: true,
          type: true,
          sentTo: true,
          summary: true,
          response: true,
          responseOn: true,
          attachment: { select: { id: true, title: true, isPublic: true } },
        },
      },
      documents: {
        where: { kind: "photo" },
        orderBy: [{ createdAt: "desc" }],
        select: photoSelect,
      },
      updates: {
        orderBy: { updatedAt: "desc" },
        select: { id: true, title: true, status: true, publishedAt: true },
      },
    },
  });
}

export type ProjectAdmin = NonNullable<Awaited<ReturnType<typeof getProjectAdmin>>>;

function projectData(input: ProjectInput) {
  return {
    name: input.name,
    slug: input.slug,
    villages: input.villages,
    place: input.place,
    planSlug: input.planSlug,
    status: input.status,
    holdReason: input.holdReason,
    summary: input.summary,
    problem: input.problem,
    beneficiaries: input.beneficiaries,
    budgetCents: input.budgetCents,
    bucket: input.bucket,
    startOn: maybeDay(input.startOn),
    expectedFinishOn: maybeDay(input.expectedFinishOn),
    finishedOn: maybeDay(input.finishedOn),
    leadId: input.leadId,
    isSample: input.isSample,
  };
}

export async function createProject(staff: Staff, input: ProjectInput): Promise<{ slug: string }> {
  return withActor(staff.id, (tx) =>
    tx.project.create({ data: projectData(input), select: { slug: true } }),
  );
}

export async function updateProject(
  staff: Staff,
  id: string,
  input: ProjectInput,
): Promise<{ slug: string }> {
  return withActor(staff.id, (tx) =>
    tx.project.update({ where: { id }, data: projectData(input), select: { slug: true } }),
  );
}

/** The project a milestone, photo or post belongs to, if this person may change it. */
async function editableProject(
  tx: DbTx,
  staff: Staff,
  projectId: string | null,
): Promise<{ id: string; slug: string } | null> {
  if (!projectId) {
    if (!canManageContent(staff.roles)) throw new NotYours();
    return null;
  }
  const project = await tx.project.findUnique({
    where: { id: projectId },
    select: { id: true, slug: true, leadId: true },
  });
  if (!project || !canEditProjectWork(staff, project)) throw new NotYours();
  return { id: project.id, slug: project.slug };
}

/** Whether this person may change the project with this id (for pages and actions). */
export async function mayEditProject(staff: Staff, projectId: string): Promise<boolean> {
  const project = await getDb().project.findUnique({
    where: { id: projectId },
    select: { leadId: true },
  });
  return project !== null && canEditProjectWork(staff, project);
}

// ---------------------------------------------------------------------------
// Milestones
// ---------------------------------------------------------------------------

async function milestoneProject(tx: DbTx, staff: Staff, milestoneId: string) {
  const m = await tx.milestone.findUnique({
    where: { id: milestoneId },
    select: { projectId: true, position: true, proofPhotoId: true },
  });
  if (!m) throw new NotYours("That milestone no longer exists.");
  const project = await editableProject(tx, staff, m.projectId);
  return { ...m, slug: project!.slug };
}

export async function addMilestone(staff: Staff, projectId: string, input: MilestoneInput) {
  return withActor(staff.id, async (tx) => {
    const project = await editableProject(tx, staff, projectId);
    const last = await tx.milestone.aggregate({ where: { projectId }, _max: { position: true } });
    await tx.milestone.create({
      data: {
        projectId,
        position: (last._max.position ?? -1) + 1,
        title: input.title,
        weight: input.weight,
      },
    });
    return project!.slug;
  });
}

export async function updateMilestone(staff: Staff, milestoneId: string, input: MilestoneInput) {
  return withActor(staff.id, async (tx) => {
    const m = await milestoneProject(tx, staff, milestoneId);
    await tx.milestone.update({
      where: { id: milestoneId },
      data: { title: input.title, weight: input.weight },
    });
    return m.slug;
  });
}

/** Swap a milestone with the one above or below it. */
export async function moveMilestone(staff: Staff, milestoneId: string, direction: "up" | "down") {
  return withActor(staff.id, async (tx) => {
    const m = await milestoneProject(tx, staff, milestoneId);
    const other = await tx.milestone.findFirst({
      where:
        direction === "up"
          ? { projectId: m.projectId, position: { lt: m.position } }
          : { projectId: m.projectId, position: { gt: m.position } },
      orderBy: { position: direction === "up" ? "desc" : "asc" },
      select: { id: true, position: true },
    });
    if (other) {
      // Positions are unique per project: park one out of the way while they swap.
      const parked = await tx.milestone.aggregate({
        where: { projectId: m.projectId },
        _max: { position: true },
      });
      await tx.milestone.update({
        where: { id: milestoneId },
        data: { position: (parked._max.position ?? 0) + 1 },
      });
      await tx.milestone.update({ where: { id: other.id }, data: { position: m.position } });
      await tx.milestone.update({ where: { id: milestoneId }, data: { position: other.position } });
    }
    return m.slug;
  });
}

export async function deleteMilestone(staff: Staff, milestoneId: string) {
  return withActor(staff.id, async (tx) => {
    const m = await milestoneProject(tx, staff, milestoneId);
    await tx.milestone.delete({ where: { id: milestoneId } });
    return m.slug;
  });
}

/**
 * Tick a milestone done, with the day and (optionally) a proof photo. The photo is stored
 * first and removed again if the database refuses.
 */
export async function markMilestoneDone(
  staff: Staff,
  milestoneId: string,
  input: MilestoneDoneInput,
  photo: { image: CleanImage; details: PhotoInput } | null,
) {
  const path = photo ? `photos/projects/${randomUUID()}.jpg` : null;
  if (photo && path) await uploadPhoto(path, photo.image.data, photo.image.mimeType);
  try {
    return await withActor(staff.id, async (tx) => {
      const m = await milestoneProject(tx, staff, milestoneId);
      const proof =
        photo && path
          ? await storePhoto(
              tx,
              staff,
              { projectId: m.projectId },
              photo.details,
              photo.image,
              path,
              {
                stage: photo.details.stage ?? "after",
              },
            )
          : null;
      await tx.milestone.update({
        where: { id: milestoneId },
        data: {
          done: true,
          doneOn: day(input.doneOn),
          note: input.note,
          ...(proof ? { proofPhotoId: proof.id } : {}),
        },
      });
      return m.slug;
    });
  } catch (error) {
    if (path) await removeFiles([path]);
    throw error;
  }
}

/** Untick a milestone (a mistake). Its photo stays in the project's photos. */
export async function markMilestoneNotDone(staff: Staff, milestoneId: string) {
  return withActor(staff.id, async (tx) => {
    const m = await milestoneProject(tx, staff, milestoneId);
    await tx.milestone.update({
      where: { id: milestoneId },
      data: { done: false, doneOn: null, proofPhotoId: null },
    });
    return m.slug;
  });
}

// ---------------------------------------------------------------------------
// Advocacy actions (admin and editors)
// ---------------------------------------------------------------------------

export async function addAdvocacy(
  staff: Staff,
  projectId: string,
  input: AdvocacyInput,
  letter: { pdf: Buffer; publish: boolean } | null,
) {
  const path = letter ? `files/${randomUUID()}.pdf` : null;
  if (letter && path) await uploadFile(path, letter.pdf, "application/pdf");
  try {
    return await withActor(staff.id, async (tx) => {
      const project = await tx.project.findUniqueOrThrow({
        where: { id: projectId },
        select: { slug: true },
      });
      const attachment =
        letter && path
          ? await tx.document.create({
              data: {
                kind: "letter",
                title: `${input.sentTo}: ${input.summary}`.slice(0, 160),
                storagePath: path,
                mimeType: "application/pdf",
                projectId,
                uploadedById: staff.id,
                ...publishFields(staff, letter.publish),
              },
              select: { id: true },
            })
          : null;
      await tx.advocacyAction.create({
        data: {
          projectId,
          takenOn: day(input.takenOn),
          type: input.type,
          sentTo: input.sentTo,
          summary: input.summary,
          response: input.response,
          responseOn: maybeDay(input.responseOn),
          attachmentId: attachment?.id ?? null,
        },
      });
      return project.slug;
    });
  } catch (error) {
    if (path) await removeFiles([path]);
    throw error;
  }
}

/** Record the reply to an action (government answered). */
export async function recordAdvocacyReply(
  staff: Staff,
  actionId: string,
  reply: { response: string; responseOn: string },
) {
  return withActor(staff.id, async (tx) => {
    const a = await tx.advocacyAction.update({
      where: { id: actionId },
      data: { response: reply.response, responseOn: day(reply.responseOn) },
      select: { project: { select: { slug: true } } },
    });
    return a.project.slug;
  });
}

export async function deleteAdvocacy(staff: Staff, actionId: string) {
  let paths: string[] = [];
  const slug = await withActor(staff.id, async (tx) => {
    const a = await tx.advocacyAction.delete({
      where: { id: actionId },
      select: { attachmentId: true, project: { select: { slug: true } } },
    });
    if (a.attachmentId) paths = await deleteDocumentRows(tx, [a.attachmentId]);
    return a.project.slug;
  });
  await removeFiles(paths);
  return slug;
}

// ---------------------------------------------------------------------------
// Photos (projects, milestones, news posts) and other files
// ---------------------------------------------------------------------------

function publishFields(staff: Staff, publish: boolean) {
  return publish
    ? { isPublic: true, approvedById: staff.id, approvedAt: new Date() }
    : { isPublic: false };
}

/** The photo consent to link: an existing one, a new one recorded now, or none. */
async function resolvePhotoConsent(
  tx: DbTx,
  staff: Staff,
  choice: PhotoConsentChoice,
): Promise<string | null> {
  if (choice.kind === "none") return null;
  if (choice.kind === "existing") return choice.id;
  const created = await tx.consent.create({
    data: {
      purpose: "photo",
      subjectName: choice.subjectName,
      subjectIsMinor: choice.subjectIsMinor,
      givenBy: choice.givenBy,
      givenOn: day(choice.givenOn),
      notes: "Recorded with a photo upload: agreed to be shown on the website.",
      recordedById: staff.id,
    },
    select: { id: true },
  });
  return created.id;
}

async function storePhoto(
  tx: DbTx,
  staff: Staff,
  target: { projectId?: string | null; updateId?: string | null; eventId?: string | null },
  details: PhotoInput,
  image: CleanImage,
  path: string,
  extra: { stage?: PhotoInput["stage"] } = {},
) {
  const photoConsentId = details.showsPeople
    ? await resolvePhotoConsent(tx, staff, details.consent)
    : null;
  return tx.document.create({
    data: {
      kind: "photo",
      title: details.caption ?? "Photo",
      caption: details.caption,
      storagePath: path,
      mimeType: image.mimeType,
      projectId: target.projectId ?? null,
      updateId: target.updateId ?? null,
      eventId: target.eventId ?? null,
      // Before / during / after is for project work only.
      photoStage: target.projectId ? (extra.stage ?? details.stage) : null,
      takenOn: maybeDay(details.takenOn),
      showsPeople: details.showsPeople,
      photoConsentId,
      uploadedById: staff.id,
      ...publishFields(staff, details.publish),
    },
    select: { id: true },
  });
}

/** Add a photo to a project, a news post or an event. */
export async function addPhoto(
  staff: Staff,
  target: { projectId: string } | { updateId: string } | { eventId: string },
  image: CleanImage,
  details: PhotoInput,
) {
  const path =
    "projectId" in target
      ? `photos/projects/${target.projectId}/${randomUUID()}.jpg`
      : "updateId" in target
        ? `photos/updates/${target.updateId}/${randomUUID()}.jpg`
        : `photos/events/${target.eventId}/${randomUUID()}.jpg`;
  await uploadPhoto(path, image.data, image.mimeType);
  try {
    return await withActor(staff.id, async (tx) => {
      if ("projectId" in target) {
        await editableProject(tx, staff, target.projectId);
        await storePhoto(tx, staff, { projectId: target.projectId }, details, image, path);
      } else if ("eventId" in target) {
        // Events belong to the admin and editors.
        await editableProject(tx, staff, null);
        if (!(await tx.event.count({ where: { id: target.eventId } }))) {
          throw new NotYours("That event no longer exists.");
        }
        await storePhoto(tx, staff, { eventId: target.eventId }, details, image, path);
      } else {
        const update = await tx.update.findUnique({
          where: { id: target.updateId },
          select: { projectId: true },
        });
        if (!update) throw new NotYours("That post no longer exists.");
        await editableProject(tx, staff, update.projectId);
        await storePhoto(tx, staff, { updateId: target.updateId }, details, image, path);
      }
    });
  } catch (error) {
    await removeFiles([path]);
    throw error;
  }
}

/** The project a document belongs to (directly, or through its post), for the lead check. */
async function documentForEdit(tx: DbTx, staff: Staff, documentId: string) {
  const doc = await tx.document.findUnique({
    where: { id: documentId },
    select: {
      id: true,
      kind: true,
      showsPeople: true,
      projectId: true,
      reportMonth: true,
      update: { select: { projectId: true } },
    },
  });
  if (!doc || doc.kind === "receipt" || doc.kind === "bank_statement" || doc.reportMonth) {
    throw new NotYours("That file no longer exists.");
  }
  if (doc.kind !== "photo" && !canManageContent(staff.roles)) throw new NotYours();
  await editableProject(tx, staff, doc.projectId ?? doc.update?.projectId ?? null);
  return doc;
}

/** Put a kept-back photo or file on the website (photos of people need their consent). */
export async function publishDocument(
  staff: Staff,
  documentId: string,
  consent: PhotoConsentChoice,
) {
  await withActor(staff.id, async (tx) => {
    const doc = await documentForEdit(tx, staff, documentId);
    if ((await tx.consent.count({ where: { evidenceId: documentId } })) > 0) {
      throw new NotYours("A signed consent form is kept private. It can't be published.");
    }
    const photoConsentId = doc.showsPeople ? await resolvePhotoConsent(tx, staff, consent) : null;
    await tx.document.update({
      where: { id: documentId },
      data: {
        ...(doc.showsPeople ? { photoConsentId } : {}),
        ...publishFields(staff, true),
      },
    });
  });
}

/** Take a photo or file off the website (it is kept, private). */
export async function unpublishDocument(staff: Staff, documentId: string) {
  await withActor(staff.id, async (tx) => {
    await documentForEdit(tx, staff, documentId);
    await tx.document.update({ where: { id: documentId }, data: { isPublic: false } });
  });
}

/** Delete document rows (not money files), unlinking them first. Returns storage paths. */
async function deleteDocumentRows(tx: DbTx, ids: readonly string[]): Promise<string[]> {
  if (!ids.length) return [];
  const docs = await tx.document.findMany({
    where: {
      id: { in: [...ids] },
      kind: { notIn: ["receipt", "bank_statement"] },
      reportMonth: null,
    },
    select: { id: true, storagePath: true },
  });
  const found = docs.map((d) => d.id);
  await tx.milestone.updateMany({
    where: { proofPhotoId: { in: found } },
    data: { proofPhotoId: null },
  });
  await tx.advocacyAction.updateMany({
    where: { attachmentId: { in: found } },
    data: { attachmentId: null },
  });
  await tx.document.deleteMany({ where: { id: { in: found } } });
  return docs.map((d) => d.storagePath);
}

export async function deleteDocument(staff: Staff, documentId: string) {
  let paths: string[] = [];
  await withActor(staff.id, async (tx) => {
    await documentForEdit(tx, staff, documentId);
    paths = await deleteDocumentRows(tx, [documentId]);
  });
  await removeFiles(paths);
}

/** A PDF for the documents list (admin and editors). */
export async function addFile(staff: Staff, input: FileInput, pdf: Buffer) {
  const path = `files/${randomUUID()}.pdf`;
  await uploadFile(path, pdf, "application/pdf");
  try {
    await withActor(staff.id, (tx) =>
      tx.document.create({
        data: {
          kind: input.kind,
          title: input.title,
          storagePath: path,
          mimeType: "application/pdf",
          projectId: input.projectId,
          uploadedById: staff.id,
          ...publishFields(staff, input.publish),
        },
      }),
    );
  } catch (error) {
    await removeFiles([path]);
    throw error;
  }
}

export async function getDocumentList() {
  return getDb().document.findMany({
    // Monthly reports made by the report button are listed in /admin/reports.
    where: { kind: { notIn: ["receipt", "bank_statement"] }, reportMonth: null },
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
      id: true,
      kind: true,
      title: true,
      mimeType: true,
      isPublic: true,
      showsPeople: true,
      createdAt: true,
      project: { select: { name: true, slug: true } },
      update: { select: { id: true, title: true } },
      uploadedBy: { select: { displayName: true } },
      photoConsent: { select: { subjectName: true, withdrawnOn: true } },
    },
  });
}

/** Photo permissions in force today, for the consent check's list. */
export async function getPhotoConsents(today: string) {
  return getDb().consent.findMany({
    where: {
      purpose: "photo",
      givenOn: { lte: todayDate(today) },
      OR: [{ withdrawnOn: null }, { withdrawnOn: { gt: todayDate(today) } }],
    },
    orderBy: { givenOn: "desc" },
    select: { id: true, subjectName: true, subjectIsMinor: true, givenBy: true, givenOn: true },
  });
}

export type PhotoConsentOption = Awaited<ReturnType<typeof getPhotoConsents>>[number];

// ---------------------------------------------------------------------------
// News posts
// ---------------------------------------------------------------------------

/** A free web address for a post or event: the slug, or the slug with -2, -3 ... */
async function freeSlug(taken: (slug: string) => Promise<boolean>, base: string): Promise<string> {
  const root = base || "post";
  for (let n = 1; n < 50; n++) {
    const slug = n === 1 ? root : `${root.slice(0, 56)}-${n}`;
    if (!(await taken(slug))) return slug;
  }
  return `${root.slice(0, 50)}-${randomUUID().slice(0, 8)}`;
}

export async function getUpdateList(staff: Staff) {
  return getDb().update.findMany({
    where: canManageContent(staff.roles) ? {} : { project: { leadId: staff.id } },
    orderBy: [{ updatedAt: "desc" }],
    take: 200,
    select: {
      id: true,
      title: true,
      status: true,
      publishedAt: true,
      updatedAt: true,
      isSample: true,
      project: { select: { name: true } },
      author: { select: { displayName: true } },
      _count: { select: { photos: true } },
    },
  });
}

export async function getUpdateAdmin(id: string) {
  return getDb().update.findUnique({
    where: { id },
    select: {
      id: true,
      slug: true,
      title: true,
      body: true,
      status: true,
      publishedAt: true,
      projectId: true,
      villages: true,
      videoUrl: true,
      isSample: true,
      updatedAt: true,
      project: { select: { leadId: true, slug: true, name: true } },
      author: { select: { displayName: true } },
      photos: { orderBy: { createdAt: "asc" }, select: photoSelect },
    },
  });
}

export type UpdateAdmin = NonNullable<Awaited<ReturnType<typeof getUpdateAdmin>>>;

export async function createUpdate(staff: Staff, input: UpdateInput): Promise<{ id: string }> {
  return withActor(staff.id, async (tx) => {
    await editableProject(tx, staff, input.projectId);
    const slug = await freeSlug(
      // "subscription" is a page of its own (/news/subscription), never a post.
      async (s) => s === "subscription" || (await tx.update.count({ where: { slug: s } })) > 0,
      slugify(input.title),
    );
    return tx.update.create({
      data: {
        slug,
        title: input.title,
        body: input.body,
        projectId: input.projectId,
        villages: input.villages,
        videoUrl: input.videoUrl,
        status: input.publish ? "published" : "draft",
        publishedAt: input.publish ? new Date() : null,
        authorId: staff.id,
        isSample: input.isSample,
      },
      select: { id: true },
    });
  });
}

export async function saveUpdate(staff: Staff, id: string, input: UpdateInput) {
  await withActor(staff.id, async (tx) => {
    const current = await tx.update.findUnique({
      where: { id },
      select: { projectId: true, publishedAt: true },
    });
    if (!current) throw new NotYours("That post no longer exists.");
    await editableProject(tx, staff, current.projectId);
    await editableProject(tx, staff, input.projectId);
    await tx.update.update({
      where: { id },
      data: {
        title: input.title,
        body: input.body,
        projectId: input.projectId,
        villages: input.villages,
        videoUrl: input.videoUrl,
        status: input.publish ? "published" : "draft",
        // The first publishing day stays the post's date.
        publishedAt: input.publish ? (current.publishedAt ?? new Date()) : current.publishedAt,
        isSample: input.isSample,
      },
    });
  });
}

export async function deleteUpdate(staff: Staff, id: string) {
  let paths: string[] = [];
  await withActor(staff.id, async (tx) => {
    const current = await tx.update.findUnique({
      where: { id },
      select: { projectId: true, photos: { select: { id: true } } },
    });
    if (!current) throw new NotYours("That post no longer exists.");
    await editableProject(tx, staff, current.projectId);
    paths = await deleteDocumentRows(
      tx,
      current.photos.map((p) => p.id),
    );
    await tx.update.delete({ where: { id } });
  });
  await removeFiles(paths);
}

// ---------------------------------------------------------------------------
// Events (admin and editors)
// ---------------------------------------------------------------------------

export async function getEventList() {
  const now = new Date();
  const rows = await getDb().event.findMany({
    orderBy: [{ approved: "asc" }, { startsAt: "desc" }],
    take: 300,
    select: {
      id: true,
      title: true,
      type: true,
      startsAt: true,
      endsAt: true,
      place: true,
      approved: true,
      dateToConfirm: true,
      submittedByName: true,
      submittedAt: true,
      recap: true,
      isSample: true,
    },
  });
  return rows.map((e) => ({ ...e, ended: (e.endsAt ?? e.startsAt) < now }));
}

export async function getEventAdmin(id: string) {
  return getDb().event.findUnique({
    where: { id },
    select: {
      id: true,
      slug: true,
      title: true,
      description: true,
      type: true,
      startsAt: true,
      endsAt: true,
      place: true,
      village: true,
      audience: true,
      organiser: true,
      contactName: true,
      contactPhone: true,
      isFree: true,
      dateToConfirm: true,
      approved: true,
      submittedByName: true,
      submittedContact: true,
      submittedNote: true,
      submittedAt: true,
      recap: true,
      isSample: true,
      approvedBy: { select: { displayName: true } },
      photos: { orderBy: { createdAt: "asc" }, select: photoSelect },
    },
  });
}

export type EventAdmin = NonNullable<Awaited<ReturnType<typeof getEventAdmin>>>;

function eventData(input: EventInput) {
  return {
    title: input.title,
    description: input.description,
    type: input.type,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    place: input.place,
    village: input.village,
    audience: input.audience,
    organiser: input.organiser,
    contactName: input.contactName,
    contactPhone: input.contactPhone,
    isFree: input.isFree,
    dateToConfirm: input.dateToConfirm,
    recap: input.recap,
    isSample: input.isSample,
  };
}

export async function createEvent(staff: Staff, input: EventInput): Promise<{ id: string }> {
  return withActor(staff.id, async (tx) => {
    const dayPart = new Date(input.startsAt.getTime() - 4 * 3600_000).toISOString().slice(0, 10);
    const slug = await freeSlug(
      async (s) => (await tx.event.count({ where: { slug: s } })) > 0,
      `${slugify(input.title, 48) || "event"}-${dayPart}`,
    );
    return tx.event.create({
      data: {
        slug,
        ...eventData(input),
        approved: input.approved,
        approvedById: input.approved ? staff.id : null,
      },
      select: { id: true },
    });
  });
}

export async function saveEvent(staff: Staff, id: string, input: EventInput) {
  await withActor(staff.id, async (tx) => {
    const current = await tx.event.findUniqueOrThrow({
      where: { id },
      select: { approved: true, approvedById: true },
    });
    await tx.event.update({
      where: { id },
      data: {
        ...eventData(input),
        approved: input.approved,
        // Whoever first approved it stays its approver.
        approvedById: input.approved ? (current.approvedById ?? staff.id) : null,
      },
    });
  });
}

/**
 * Approve a waiting event as it stands: it goes on the calendar. (The database records the
 * acting user as its approver.)
 */
export async function approveEvent(staff: Staff, id: string) {
  await withActor(staff.id, async (tx) => {
    const current = await tx.event.findUnique({ where: { id }, select: { approved: true } });
    if (!current) throw new NotYours("That event no longer exists.");
    if (current.approved) return;
    await tx.event.update({ where: { id }, data: { approved: true, approvedById: staff.id } });
  });
}

/** Delete an event (a rejected submission, or one called off) with its photos. */
export async function deleteEvent(staff: Staff, id: string) {
  let paths: string[] = [];
  await withActor(staff.id, async (tx) => {
    const photos = await tx.document.findMany({ where: { eventId: id }, select: { id: true } });
    paths = await deleteDocumentRows(
      tx,
      photos.map((p) => p.id),
    );
    await tx.event.delete({ where: { id } });
  });
  await removeFiles(paths);
}

// ---------------------------------------------------------------------------
// Site settings (admin)
// ---------------------------------------------------------------------------

export async function getSettingsAdmin() {
  return getDb().siteSettings.findUnique({
    where: { id: 1 },
    select: {
      emergencyMode: true,
      emergencyMessage: true,
      whatsappUrl: true,
      updatedAt: true,
      updatedById: true,
    },
  });
}

export async function saveSettings(staff: Staff, input: SettingsInput) {
  await withActor(staff.id, (tx) =>
    tx.siteSettings.upsert({
      where: { id: 1 },
      create: { id: 1, ...input, updatedById: staff.id },
      update: { ...input, updatedById: staff.id },
    }),
  );
}

// ---------------------------------------------------------------------------
// Audit log (admin, read only)
// ---------------------------------------------------------------------------

export async function getAuditPage(filters: AuditFilters) {
  const range = auditRange(filters);
  const rows = await getDb().auditLog.findMany({
    where: {
      ...(filters.userId ? { actorId: filters.userId } : {}),
      ...(filters.system ? { actorId: null } : {}),
      ...(filters.table ? { tableName: filters.table } : {}),
      ...(range.gte || range.lt ? { at: range } : {}),
      ...(filters.before ? { id: { lt: filters.before } } : {}),
    },
    orderBy: { id: "desc" },
    take: AUDIT_PAGE_SIZE + 1,
    select: {
      id: true,
      at: true,
      tableName: true,
      rowId: true,
      action: true,
      actorId: true,
      dbRole: true,
      oldData: true,
      newData: true,
    },
  });
  const more = rows.length > AUDIT_PAGE_SIZE;
  const page = more ? rows.slice(0, AUDIT_PAGE_SIZE) : rows;
  return { rows: page, older: more ? page[page.length - 1].id : null };
}

/** Everyone who has ever had a login, for the "who" filter and the names in the list. */
export async function getAuditPeople() {
  return getDb().user.findMany({
    orderBy: { displayName: "asc" },
    select: { id: true, displayName: true, email: true, active: true },
  });
}
