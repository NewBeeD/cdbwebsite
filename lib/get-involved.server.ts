import "server-only";
import { randomUUID } from "node:crypto";
import type { Staff } from "./auth/staff";
import { rateVerdict, type RateVerdict } from "./contact";
import { getDb, withActor } from "./db";
import { emailConfig, resendSender, type EmailSender } from "./email";
import { removeFiles, uploadPhoto } from "./files.server";
import {
  GET_INVOLVED_RATE_LIMITS,
  staffEmail,
  VOLUNTEER_CONSENT_TEXT,
  type GetInvolvedForm,
  type IdeaInput,
  type IdeaReview,
  type IdeaStatus,
  type ReportInput,
  type VolunteerInput,
  type VolunteerSkill,
} from "./get-involved";
import type { IssueKind, IssueModeration, IssueStatus } from "./issues";
import { ISSUE_KIND_SHORT } from "./issues";
import { VILLAGE_LABELS, type Village } from "./places";
import { absoluteUrl } from "./site";
import type { CleanImage } from "./upload-images";

// Get involved (Prompt 7.5): saving the three public forms (no staff actor; the database
// stamps the times and keeps them as sent), their rate limits and staff emails, and the
// admin's reads and writes. The volunteer list, the ideas and who reported a problem are
// PRIVATE: only the admin pages read them.

const MINUTE = 60_000;

/** May this sender send one more of this form now? */
export async function checkGetInvolvedRate(
  form: GetInvolvedForm,
  hash: string,
  now = new Date(),
): Promise<RateVerdict> {
  const db = getDb();
  const since = (minutes: number) => new Date(now.getTime() - minutes * MINUTE);
  const count = (mins: number, mine: boolean): Promise<number> => {
    const sender = mine ? { senderHash: hash } : {};
    switch (form) {
      case "volunteer":
        return db.volunteerSignup.count({ where: { ...sender, createdAt: { gte: since(mins) } } });
      case "idea":
        return db.idea.count({ where: { ...sender, createdAt: { gte: since(mins) } } });
      case "report":
        return db.issue.count({ where: { ...sender, reportedAt: { gte: since(mins) } } });
    }
  };
  const [sender10Min, senderDay, everyoneHour] = await Promise.all([
    count(10, true),
    count(24 * 60, true),
    count(60, false),
  ]);
  return rateVerdict({ sender10Min, senderDay, everyoneHour }, GET_INVOLVED_RATE_LIMITS[form]);
}

export async function saveVolunteer(input: VolunteerInput, hash: string): Promise<string> {
  const db = getDb();
  const { projectSlug, ...rest } = input;
  const project = projectSlug
    ? await db.project.findUnique({ where: { slug: projectSlug }, select: { id: true } })
    : null;
  const row = await db.volunteerSignup.create({
    data: {
      ...rest,
      projectId: project?.id ?? null,
      consentText: VOLUNTEER_CONSENT_TEXT,
      senderHash: hash,
    },
    select: { id: true },
  });
  return row.id;
}

export async function saveIdea(input: IdeaInput, hash: string): Promise<string> {
  const row = await getDb().idea.create({
    data: { ...input, senderHash: hash },
    select: { id: true },
  });
  return row.id;
}

/** Where a report's photo is kept in the private bucket (made by the server, never typed). */
function issuePhotoPath(now = new Date()): string {
  return `issues/${now.getUTCFullYear()}/${randomUUID()}.jpg`;
}

/**
 * Save a report, hidden until staff publish it. The photo (already cleaned: no location
 * data) goes into the private bucket first; if the report can't be saved, it is removed.
 */
export async function saveReport(
  input: ReportInput,
  photo: CleanImage | null,
  hash: string,
): Promise<{ id: string; number: number }> {
  const photoPath = photo ? issuePhotoPath() : null;
  if (photo && photoPath) await uploadPhoto(photoPath, photo.data, photo.mimeType);
  try {
    return await getDb().issue.create({
      data: { ...input, photoPath, senderHash: hash },
      select: { id: true, number: true },
    });
  } catch (error) {
    if (photoPath) await removeFiles([photoPath]);
    throw error;
  }
}

/**
 * Tell staff something came in (best effort: run it after the response). With email not
 * set up, it simply waits in the admin.
 */
export async function notifyStaff(
  form: GetInvolvedForm,
  summary: string,
  adminPath: string,
  sender?: EmailSender,
): Promise<void> {
  const config = emailConfig();
  if (!config.enabled) {
    console.info(`Get involved: a ${form} was saved; no email sent (${config.reason}).`);
    return;
  }
  const { subject, text } = staffEmail(form, summary, absoluteUrl(adminPath));
  try {
    await (sender ?? resendSender(config.apiKey)).send(
      { to: config.adminTo, subject, text },
      config.from,
    );
  } catch (error) {
    console.error(`Get involved: a ${form} was saved, but the email to staff failed`, error);
  }
}

/** The staff email's one line about a report: no words from the reporter. */
export function reportSummary(input: { kind: IssueKind; village: Village }, number: number) {
  return `Issue #${number}, ${ISSUE_KIND_SHORT[input.kind].toLowerCase()} in ${VILLAGE_LABELS[input.village]}`;
}

// ---------------------------------------------------------------------------
// Admin: the volunteer list (admin only)
// ---------------------------------------------------------------------------

export type VolunteerRow = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  village: Village | null;
  skills: VolunteerSkill[];
  otherSkills: string | null;
  availability: string | null;
  note: string | null;
  project: { slug: string; name: string } | null;
  consentText: string;
  consentedAt: Date;
  contactedAt: Date | null;
  contactedBy: string | null;
  createdAt: Date;
};

/** Everyone who signed up, newest first; not yet contacted first. */
export async function getVolunteers(): Promise<VolunteerRow[]> {
  const db = getDb();
  const rows = await db.volunteerSignup.findMany({
    orderBy: [{ createdAt: "desc" }],
    select: {
      id: true,
      name: true,
      phone: true,
      email: true,
      village: true,
      skills: true,
      otherSkills: true,
      availability: true,
      note: true,
      consentText: true,
      consentedAt: true,
      contactedAt: true,
      contactedById: true,
      createdAt: true,
      project: { select: { slug: true, name: true } },
    },
  });
  const ids = [...new Set(rows.flatMap((r) => (r.contactedById ? [r.contactedById] : [])))];
  const names = new Map(
    (
      await db.user.findMany({
        where: { id: { in: ids } },
        select: { id: true, displayName: true },
      })
    ).map((u) => [u.id, u.displayName]),
  );
  return rows
    .map(({ contactedById, ...r }) => ({
      ...r,
      contactedBy: contactedById ? (names.get(contactedById) ?? "a former staff member") : null,
    }))
    .sort((a, b) => Number(a.contactedAt !== null) - Number(b.contactedAt !== null));
}

export async function markVolunteerContacted(staff: Staff, id: string) {
  // The database records who (the actor) and when (its clock).
  await withActor(staff.id, (tx) =>
    tx.volunteerSignup.update({
      where: { id },
      data: { contactedAt: new Date(), contactedById: staff.id },
    }),
  );
}

export async function deleteVolunteer(staff: Staff, id: string) {
  await withActor(staff.id, (tx) => tx.volunteerSignup.delete({ where: { id } }));
}

// ---------------------------------------------------------------------------
// Admin: the ideas box (admin and editors)
// ---------------------------------------------------------------------------

export type IdeaRow = {
  id: string;
  idea: string;
  village: Village | null;
  name: string | null;
  contact: string | null;
  status: IdeaStatus;
  staffNote: string | null;
  project: { id: string; slug: string; name: string } | null;
  createdAt: Date;
};

/** New ideas first, then the rest; newest first within each. */
export async function getIdeas(): Promise<IdeaRow[]> {
  const rows = await getDb().idea.findMany({
    orderBy: [{ createdAt: "desc" }],
    select: {
      id: true,
      idea: true,
      village: true,
      name: true,
      contact: true,
      status: true,
      staffNote: true,
      createdAt: true,
      project: { select: { id: true, slug: true, name: true } },
    },
  });
  return rows.sort((a, b) => Number(a.status !== "new") - Number(b.status !== "new"));
}

export async function reviewIdea(staff: Staff, id: string, input: IdeaReview) {
  await withActor(staff.id, (tx) => tx.idea.update({ where: { id }, data: input }));
}

export async function deleteIdea(staff: Staff, id: string) {
  await withActor(staff.id, (tx) => tx.idea.delete({ where: { id } }));
}

// ---------------------------------------------------------------------------
// Admin: reported problems (admin and editors)
// ---------------------------------------------------------------------------

export type IssueAdminRow = {
  id: string;
  number: number;
  kind: IssueKind;
  village: Village;
  place: string;
  description: string;
  photoPath: string | null;
  photoPublic: boolean;
  published: boolean;
  publishedAt: Date | null;
  status: IssueStatus;
  statusNote: string | null;
  statusChangedAt: Date;
  projectId: string | null;
  reporterName: string | null;
  reporterContact: string | null;
  fromPublic: boolean;
  reportedAt: Date;
  isSample: boolean;
};

const ADMIN_ISSUE_SELECT = {
  id: true,
  number: true,
  kind: true,
  village: true,
  place: true,
  description: true,
  photoPath: true,
  photoPublic: true,
  published: true,
  publishedAt: true,
  status: true,
  statusNote: true,
  statusChangedAt: true,
  projectId: true,
  reporterName: true,
  reporterContact: true,
  senderHash: true,
  reportedAt: true,
  isSample: true,
} as const;

function toAdminRow({
  senderHash,
  ...r
}: Omit<IssueAdminRow, "fromPublic"> & { senderHash: string | null }): IssueAdminRow {
  return { ...r, fromPublic: senderHash !== null };
}

/** Waiting reports (not yet published) first, oldest first; then the rest, newest first. */
export async function getIssuesAdmin(): Promise<{
  waiting: IssueAdminRow[];
  published: IssueAdminRow[];
}> {
  const db = getDb().issue;
  const [waiting, published] = await Promise.all([
    db.findMany({
      where: { published: false },
      orderBy: { number: "asc" },
      select: ADMIN_ISSUE_SELECT,
    }),
    db.findMany({
      where: { published: true },
      orderBy: { number: "desc" },
      select: ADMIN_ISSUE_SELECT,
    }),
  ]);
  return { waiting: waiting.map(toAdminRow), published: published.map(toAdminRow) };
}

export async function getIssueAdmin(number: number): Promise<IssueAdminRow | null> {
  if (!Number.isSafeInteger(number) || number < 1) return null;
  const row = await getDb().issue.findUnique({ where: { number }, select: ADMIN_ISSUE_SELECT });
  return row ? toAdminRow(row) : null;
}

export async function moderateIssue(staff: Staff, id: string, input: IssueModeration) {
  await withActor(staff.id, (tx) => tx.issue.update({ where: { id }, data: input }));
}

/** Take a report's photo away for good (it showed something private). */
export async function removeIssuePhoto(staff: Staff, id: string) {
  const path = await withActor(staff.id, async (tx) => {
    const before = await tx.issue.findUnique({ where: { id }, select: { photoPath: true } });
    await tx.issue.update({ where: { id }, data: { photoPath: null, photoPublic: false } });
    return before?.photoPath ?? null;
  });
  if (path) await removeFiles([path]);
}

/** Delete a report (spam, a repeat, or a "forget me" request), with its photo. */
export async function deleteIssue(staff: Staff, id: string) {
  const path = await withActor(staff.id, async (tx) => {
    const row = await tx.issue.delete({ where: { id }, select: { photoPath: true } });
    return row.photoPath;
  });
  if (path) await removeFiles([path]);
}

/** For the dashboard: what is waiting. */
export async function countGetInvolvedWaiting(): Promise<{
  volunteers: number;
  ideas: number;
  issues: number;
}> {
  const db = getDb();
  const [volunteers, ideas, issues] = await Promise.all([
    db.volunteerSignup.count({ where: { contactedAt: null } }),
    db.idea.count({ where: { status: "new" } }),
    db.issue.count({ where: { published: false } }),
  ]);
  return { volunteers, ideas, issues };
}

/** The database's refusals, in the words staff should see. */
export function getInvolvedRefusal(error: unknown): string | null {
  const parts: string[] = [];
  let e: unknown = error;
  for (let i = 0; e && i < 5; i++) {
    if (e instanceof Error) parts.push(e.message);
    const meta = (e as { meta?: unknown }).meta;
    if (meta) parts.push(JSON.stringify(meta));
    e = (e as { cause?: unknown }).cause;
  }
  const text = parts.join(" ");
  const known: [RegExp, string][] = [
    [/Only an admin can update the volunteer list/, "Only an admin can update the volunteer list."],
    [/Only an admin can delete from the [a-z ]+ list/, "Only an admin can delete from this list."],
    [/Getting in touch is recorded once/, "That was already recorded."],
    [/Only an admin or editor can change [^."\n]+/, ""],
    [/issues_status_note_needed/, "Say who it was passed to, or why it is closed."],
    [/issues_photo_public_checked/, "A photo shows only on a published report."],
    [/keeps the photo it was sent with/, "A report keeps the photo it was sent with."],
  ];
  for (const [pattern, words] of known) {
    const m = pattern.exec(text);
    if (m) return words || `${m[0].trim()}.`;
  }
  return null;
}
