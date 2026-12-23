"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { canManageContent } from "@/lib/auth/roles";
import { requireStaff, type Staff } from "@/lib/auth/staff";
import {
  field,
  parseAdvocacy,
  parseMilestone,
  parseMilestoneDone,
  parsePhoto,
  parseProject,
} from "@/lib/content-admin";
import {
  addAdvocacy as addAdvocacyRow,
  addMilestone as addMilestoneRow,
  addPhoto,
  createProject as createProjectRow,
  deleteAdvocacy as deleteAdvocacyRow,
  deleteMilestone as deleteMilestoneRow,
  getLeadOptions,
  getPhotoConsents,
  markMilestoneDone,
  markMilestoneNotDone,
  mayEditProject,
  moveMilestone as moveMilestoneRow,
  recordAdvocacyReply,
  updateMilestone as updateMilestoneRow,
  updateProject as updateProjectRow,
} from "@/lib/content-admin.server";
import { PLAN_SLUGS } from "@/lib/manifesto";
import { dominicaToday, parseDay } from "@/lib/money-entry";
import { UploadProblem } from "@/lib/upload-images";
import {
  contentChanged,
  failure,
  fileFrom,
  idFrom,
  invalid,
  pdfFrom,
  photoFrom,
  refused,
  RELOAD,
} from "../_components/action-helpers";
import type { FormState } from "../_components/form-bits";

// Projects, milestones, advocacy actions and project photos. Each action checks the role
// itself, and the database checks it again (a lead only ever changes their own project).

/** Admin or editor (projects and advocacy actions). */
async function requireEditor(): Promise<Staff> {
  const staff = await requireStaff("projects");
  if (!canManageContent(staff.roles)) redirect("/admin/projects?denied=edit");
  return staff;
}

async function projectContext(currentLead: string | null = null) {
  const leads = await getLeadOptions(currentLead);
  return { planSlugs: PLAN_SLUGS, leadIds: new Set(leads.map((l) => l.id)) };
}

// ---------------------------------------------------------------------------
// Projects (admin and editors)
// ---------------------------------------------------------------------------

export async function createProject(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireEditor();
  const parsed = parseProject(form, await projectContext());
  if (!parsed.ok) return invalid(prev, form, parsed.errors);
  let slug: string;
  try {
    ({ slug } = await createProjectRow(staff, parsed.value));
  } catch (error) {
    return refused(prev, form, failure(error, "The project couldn't be saved. Try again."));
  }
  contentChanged();
  redirect(`/admin/projects/${slug}?saved=1`);
}

export async function updateProject(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireEditor();
  const projectId = idFrom(form, "projectId");
  if (!projectId) return refused(prev, form, RELOAD);
  const parsed = parseProject(form, await projectContext(idFrom(form, "leadId")));
  if (!parsed.ok) return invalid(prev, form, parsed.errors);
  let slug: string;
  try {
    ({ slug } = await updateProjectRow(staff, projectId, parsed.value));
  } catch (error) {
    return refused(prev, form, failure(error, "The project couldn't be saved. Try again."));
  }
  contentChanged();
  redirect(`/admin/projects/${slug}?saved=1`);
}

// ---------------------------------------------------------------------------
// Milestones (editors, and a project's own lead)
// ---------------------------------------------------------------------------

/** A change was saved: drop the public cache, redraw this page, and say so. */
function done(message: string, attempt?: number): FormState {
  contentChanged();
  refresh();
  return { message, attempt };
}

export async function addMilestone(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("projects");
  const projectId = idFrom(form, "projectId");
  if (!projectId) return refused(prev, form, RELOAD);
  const parsed = parseMilestone(form);
  if (!parsed.ok) return invalid(prev, form, parsed.errors);
  try {
    await addMilestoneRow(staff, projectId, parsed.value);
    return done(`Milestone added: ${parsed.value.title}.`, (prev.attempt ?? 0) + 1);
  } catch (error) {
    return refused(prev, form, failure(error, "The milestone couldn't be saved. Try again."));
  }
}

export async function updateMilestone(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("projects");
  const milestoneId = idFrom(form, "milestoneId");
  if (!milestoneId) return refused(prev, form, RELOAD);
  const parsed = parseMilestone(form);
  if (!parsed.ok) return invalid(prev, form, parsed.errors);
  try {
    await updateMilestoneRow(staff, milestoneId, parsed.value);
    return done("Milestone saved.");
  } catch (error) {
    return refused(prev, form, failure(error, "The milestone couldn't be saved. Try again."));
  }
}

/** Tick done: the day, a note, and (optionally) a proof photo with the consent check. */
export async function completeMilestone(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("projects");
  const milestoneId = idFrom(form, "milestoneId");
  if (!milestoneId) return refused(prev, form, RELOAD);
  const today = dominicaToday();
  const hasPhoto = fileFrom(form, "photo") !== null;
  const parsed = parseMilestoneDone(form, today);
  const consents = hasPhoto ? await getPhotoConsents(today) : [];
  const photo = hasPhoto
    ? parsePhoto(form, { today, consentIds: new Set(consents.map((c) => c.id)) })
    : null;
  const errors = {
    ...(parsed.ok ? {} : parsed.errors),
    ...(photo && !photo.ok ? photo.errors : {}),
  };
  if (!parsed.ok || (photo && !photo.ok)) return invalid(prev, form, errors, hasPhoto);
  let slug: string;
  try {
    const image = hasPhoto ? await photoFrom(form) : null;
    slug = await markMilestoneDone(
      staff,
      milestoneId,
      parsed.value,
      image && photo?.ok ? { image, details: photo.value } : null,
    );
  } catch (error) {
    const message = failure(error, "The milestone couldn't be saved. Try again.");
    return error instanceof UploadProblem
      ? invalid(prev, form, { photo: message })
      : refused(prev, form, message);
  }
  // The tick form is replaced by "Mark not done": say so on the page itself.
  contentChanged();
  redirect(`/admin/projects/${slug}?notice=ticked`);
}

export async function reopenMilestone(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("projects");
  const milestoneId = idFrom(form, "milestoneId");
  if (!milestoneId) return refused(prev, form, RELOAD);
  let slug: string;
  try {
    slug = await markMilestoneNotDone(staff, milestoneId);
  } catch (error) {
    return refused(prev, form, failure(error, "The milestone couldn't be changed. Try again."));
  }
  contentChanged();
  redirect(`/admin/projects/${slug}?notice=reopened`);
}

export async function moveMilestone(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("projects");
  const milestoneId = idFrom(form, "milestoneId");
  const direction = field(form, "direction");
  if (!milestoneId || (direction !== "up" && direction !== "down")) {
    return refused(prev, form, RELOAD);
  }
  try {
    await moveMilestoneRow(staff, milestoneId, direction);
    return done("Moved.");
  } catch (error) {
    return refused(prev, form, failure(error, "The milestone couldn't be moved. Try again."));
  }
}

export async function deleteMilestone(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("projects");
  const milestoneId = idFrom(form, "milestoneId");
  if (!milestoneId) return refused(prev, form, RELOAD);
  let slug: string;
  try {
    slug = await deleteMilestoneRow(staff, milestoneId);
  } catch (error) {
    return refused(prev, form, failure(error, "The milestone couldn't be deleted. Try again."));
  }
  contentChanged();
  redirect(`/admin/projects/${slug}?notice=milestone-deleted`);
}

// ---------------------------------------------------------------------------
// Advocacy actions (admin and editors)
// ---------------------------------------------------------------------------

export async function addAdvocacy(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireEditor();
  const projectId = idFrom(form, "projectId");
  if (!projectId) return refused(prev, form, RELOAD);
  const parsed = parseAdvocacy(form, dominicaToday());
  const hasFile = fileFrom(form, "file") !== null;
  if (!parsed.ok) return invalid(prev, form, parsed.errors);
  try {
    const pdf = hasFile ? await pdfFrom(form) : null;
    const publish = field(form, "publishLetter") === "on";
    await addAdvocacyRow(staff, projectId, parsed.value, pdf ? { pdf, publish } : null);
  } catch (error) {
    const message = failure(error, "The action couldn't be saved. Try again.");
    return error instanceof UploadProblem
      ? invalid(prev, form, { file: message })
      : refused(prev, form, message);
  }
  contentChanged();
  refresh();
  return {
    message: "Action recorded. The count on the project page has gone up.",
    attempt: (prev.attempt ?? 0) + 1,
  };
}

export async function replyAdvocacy(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireEditor();
  const actionId = idFrom(form, "actionId");
  if (!actionId) return refused(prev, form, RELOAD);
  const response = field(form, "response");
  const responseOn = parseDay(field(form, "responseOn"));
  const errors: Record<string, string> = {};
  if (!response) errors.response = "Say what the reply was.";
  else if (response.length > 1000) errors.response = "Use 1000 characters or fewer.";
  if (!responseOn) errors.responseOn = "Enter the day the reply came.";
  else if (responseOn > dominicaToday()) errors.responseOn = "That day hasn't come yet.";
  if (Object.keys(errors).length) return invalid(prev, form, errors);
  try {
    await recordAdvocacyReply(staff, actionId, { response, responseOn: responseOn! });
  } catch (error) {
    return refused(prev, form, failure(error, "The reply couldn't be saved. Try again."));
  }
  contentChanged();
  refresh();
  return { message: "Reply recorded." };
}

export async function deleteAdvocacy(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireEditor();
  const actionId = idFrom(form, "actionId");
  if (!actionId) return refused(prev, form, RELOAD);
  let slug: string;
  try {
    slug = await deleteAdvocacyRow(staff, actionId);
  } catch (error) {
    return refused(prev, form, failure(error, "The action couldn't be deleted. Try again."));
  }
  contentChanged();
  redirect(`/admin/projects/${slug}?notice=action-deleted`);
}

// ---------------------------------------------------------------------------
// Project photos (editors, and a project's own lead)
// ---------------------------------------------------------------------------

export async function addProjectPhoto(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("projects");
  const projectId = idFrom(form, "projectId");
  if (!projectId) return refused(prev, form, RELOAD);
  if (!(await mayEditProject(staff, projectId))) {
    return refused(prev, form, "That isn't one of your projects.");
  }
  const today = dominicaToday();
  const consents = await getPhotoConsents(today);
  const parsed = parsePhoto(form, { today, consentIds: new Set(consents.map((c) => c.id)) });
  const hasPhoto = fileFrom(form, "photo") !== null;
  if (!hasPhoto) {
    return invalid(prev, form, { ...(parsed.ok ? {} : parsed.errors), photo: "Choose a photo." });
  }
  if (!parsed.ok) return invalid(prev, form, parsed.errors, true);
  try {
    const image = (await photoFrom(form))!;
    await addPhoto(staff, { projectId }, image, parsed.value);
  } catch (error) {
    const message = failure(error, "The photo couldn't be saved. Try again.");
    return error instanceof UploadProblem
      ? invalid(prev, form, { photo: message })
      : refused(prev, form, message);
  }
  contentChanged();
  refresh();
  return {
    message: parsed.value.publish
      ? "Photo saved and shown on the project page."
      : "Photo saved. It stays private until you publish it.",
    attempt: (prev.attempt ?? 0) + 1,
  };
}
