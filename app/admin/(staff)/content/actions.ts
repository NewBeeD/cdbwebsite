"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { canManageContent } from "@/lib/auth/roles";
import { requireStaff, type Staff } from "@/lib/auth/staff";
import {
  parseEvent,
  parseFileUpload,
  parsePhoto,
  parsePublishPhoto,
  parseUpdate,
} from "@/lib/content-admin";
import {
  addFile,
  addPhoto,
  approveEvent as approveEventRow,
  createEvent as createEventRow,
  createUpdate as createUpdateRow,
  deleteDocument as deleteDocumentRow,
  deleteEvent as deleteEventRow,
  deleteUpdate as deleteUpdateRow,
  getEditableProjects,
  getPhotoConsents,
  publishDocument as publishDocumentRow,
  saveEvent as saveEventRow,
  saveUpdate as saveUpdateRow,
  unpublishDocument as unpublishDocumentRow,
} from "@/lib/content-admin.server";
import { getDb } from "@/lib/db";
import { dominicaToday } from "@/lib/money-entry";
import { UploadProblem } from "@/lib/upload-images";
import {
  backWithNotice,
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

// News posts, events, documents and the publish / hide / delete of any photo or file.
// Each action checks the role itself; the database checks it again.

async function requireEditor(): Promise<Staff> {
  const staff = await requireStaff("content");
  if (!canManageContent(staff.roles)) redirect("/admin/content?denied=edit");
  return staff;
}

async function updateContext(staff: Staff) {
  const projects = await getEditableProjects(staff);
  return {
    projectIds: new Set(projects.map((p) => p.id)),
    needsProject: !canManageContent(staff.roles),
  };
}

// ---------------------------------------------------------------------------
// News posts (editors, and a project lead for their own projects)
// ---------------------------------------------------------------------------

export async function createUpdate(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("content");
  const parsed = parseUpdate(form, await updateContext(staff));
  if (!parsed.ok) return invalid(prev, form, parsed.errors);
  let id: string;
  try {
    ({ id } = await createUpdateRow(staff, parsed.value));
  } catch (error) {
    return refused(prev, form, failure(error, "The post couldn't be saved. Try again."));
  }
  contentChanged();
  redirect(`/admin/content/updates/${id}?saved=${parsed.value.publish ? "published" : "draft"}`);
}

export async function saveUpdate(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("content");
  const id = idFrom(form, "updateId");
  if (!id) return refused(prev, form, RELOAD);
  const parsed = parseUpdate(form, await updateContext(staff));
  if (!parsed.ok) return invalid(prev, form, parsed.errors);
  try {
    await saveUpdateRow(staff, id, parsed.value);
  } catch (error) {
    return refused(prev, form, failure(error, "The post couldn't be saved. Try again."));
  }
  contentChanged();
  refresh();
  return {
    attempt: (prev.attempt ?? 0) + 1,
    message: parsed.value.publish
      ? "Saved and published. It shows on the website now."
      : "Saved as a draft. Only staff can see it.",
  };
}

export async function deleteUpdate(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("content");
  const id = idFrom(form, "updateId");
  if (!id) return refused(prev, form, RELOAD);
  try {
    await deleteUpdateRow(staff, id);
  } catch (error) {
    return refused(prev, form, failure(error, "The post couldn't be deleted. Try again."));
  }
  contentChanged();
  redirect("/admin/content/updates?deleted=1");
}

export async function addUpdatePhoto(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("content");
  const updateId = idFrom(form, "updateId");
  if (!updateId) return refused(prev, form, RELOAD);
  const today = dominicaToday();
  const consents = await getPhotoConsents(today);
  const parsed = parsePhoto(form, { today, consentIds: new Set(consents.map((c) => c.id)) });
  if (!fileFrom(form, "photo")) {
    return invalid(prev, form, { ...(parsed.ok ? {} : parsed.errors), photo: "Choose a photo." });
  }
  if (!parsed.ok) return invalid(prev, form, parsed.errors, true);
  try {
    await addPhoto(staff, { updateId }, (await photoFrom(form))!, parsed.value);
  } catch (error) {
    const message = failure(error, "The photo couldn't be saved. Try again.");
    return error instanceof UploadProblem
      ? invalid(prev, form, { photo: message })
      : refused(prev, form, message);
  }
  contentChanged();
  refresh();
  return {
    attempt: (prev.attempt ?? 0) + 1,
    message: parsed.value.publish
      ? "Photo saved. It shows with the post once the post is published."
      : "Photo saved. It stays private until you publish it.",
  };
}

// ---------------------------------------------------------------------------
// Any photo or file: publish (with the consent check), hide, delete
// ---------------------------------------------------------------------------

export async function publishDocument(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("content");
  const id = idFrom(form, "documentId");
  if (!id) return refused(prev, form, RELOAD);
  const doc = await getDb().document.findUnique({ where: { id }, select: { showsPeople: true } });
  if (!doc) return refused(prev, form, "That file no longer exists.");
  const today = dominicaToday();
  const consents = doc.showsPeople ? await getPhotoConsents(today) : [];
  const parsed = parsePublishPhoto(form, {
    today,
    consentIds: new Set(consents.map((c) => c.id)),
    showsPeople: doc.showsPeople,
  });
  if (!parsed.ok) return invalid(prev, form, parsed.errors);
  try {
    await publishDocumentRow(staff, id, parsed.value.consent);
  } catch (error) {
    return refused(prev, form, failure(error, "It couldn't be published. Try again."));
  }
  contentChanged();
  backWithNotice(form, "/admin/content/documents", "published");
}

export async function unpublishDocument(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("content");
  const id = idFrom(form, "documentId");
  if (!id) return refused(prev, form, RELOAD);
  try {
    await unpublishDocumentRow(staff, id);
  } catch (error) {
    return refused(prev, form, failure(error, "It couldn't be hidden. Try again."));
  }
  contentChanged();
  backWithNotice(form, "/admin/content/documents", "hidden");
}

export async function deleteDocument(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("content");
  const id = idFrom(form, "documentId");
  if (!id) return refused(prev, form, RELOAD);
  try {
    await deleteDocumentRow(staff, id);
  } catch (error) {
    return refused(prev, form, failure(error, "It couldn't be deleted. Try again."));
  }
  contentChanged();
  backWithNotice(form, "/admin/content/documents", "deleted");
}

// ---------------------------------------------------------------------------
// Documents (PDF files; admin and editors)
// ---------------------------------------------------------------------------

export async function uploadFile(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireEditor();
  const projects = await getEditableProjects(staff);
  const parsed = parseFileUpload(form, { projectIds: new Set(projects.map((p) => p.id)) });
  const hasFile = fileFrom(form, "file") !== null;
  if (!parsed.ok || !hasFile) {
    return invalid(prev, form, {
      ...(parsed.ok ? {} : parsed.errors),
      file: hasFile ? "Choose the file again (files aren't kept)." : "Choose a PDF file.",
    });
  }
  try {
    await addFile(staff, parsed.value, (await pdfFrom(form))!);
  } catch (error) {
    const message = failure(error, "The file couldn't be saved. Try again.");
    return error instanceof UploadProblem
      ? invalid(prev, form, { file: message })
      : refused(prev, form, message);
  }
  contentChanged();
  refresh();
  return {
    attempt: (prev.attempt ?? 0) + 1,
    message: parsed.value.publish
      ? "File saved and public. Its hidden details (author, software) were removed."
      : "File saved, private. Its hidden details (author, software) were removed.",
  };
}

// ---------------------------------------------------------------------------
// Events (admin and editors)
// ---------------------------------------------------------------------------

export async function createEvent(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireEditor();
  const parsed = parseEvent(form);
  if (!parsed.ok) return invalid(prev, form, parsed.errors);
  let id: string;
  try {
    ({ id } = await createEventRow(staff, parsed.value));
  } catch (error) {
    return refused(prev, form, failure(error, "The event couldn't be saved. Try again."));
  }
  contentChanged();
  redirect(`/admin/content/events/${id}?saved=1`);
}

export async function saveEvent(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireEditor();
  const id = idFrom(form, "eventId");
  if (!id) return refused(prev, form, RELOAD);
  const parsed = parseEvent(form);
  if (!parsed.ok) return invalid(prev, form, parsed.errors);
  try {
    await saveEventRow(staff, id, parsed.value);
  } catch (error) {
    return refused(prev, form, failure(error, "The event couldn't be saved. Try again."));
  }
  contentChanged();
  refresh();
  return {
    attempt: (prev.attempt ?? 0) + 1,
    message: parsed.value.approved
      ? "Event saved. It shows on the Events page."
      : "Event saved. It stays hidden until it is approved.",
  };
}

/** Approve a waiting event as it stands (one step, from its page or the queue). */
export async function approveEvent(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireEditor();
  const id = idFrom(form, "eventId");
  if (!id) return refused(prev, form, RELOAD);
  try {
    await approveEventRow(staff, id);
  } catch (error) {
    return refused(prev, form, failure(error, "The event couldn't be approved. Try again."));
  }
  contentChanged();
  backWithNotice(form, "/admin/content/events", "event-approved");
}

export async function addEventPhoto(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireEditor();
  const eventId = idFrom(form, "eventId");
  if (!eventId) return refused(prev, form, RELOAD);
  const today = dominicaToday();
  const consents = await getPhotoConsents(today);
  const parsed = parsePhoto(form, { today, consentIds: new Set(consents.map((c) => c.id)) });
  if (!fileFrom(form, "photo")) {
    return invalid(prev, form, { ...(parsed.ok ? {} : parsed.errors), photo: "Choose a photo." });
  }
  if (!parsed.ok) return invalid(prev, form, parsed.errors, true);
  try {
    await addPhoto(staff, { eventId }, (await photoFrom(form))!, parsed.value);
  } catch (error) {
    const message = failure(error, "The photo couldn't be saved. Try again.");
    return error instanceof UploadProblem
      ? invalid(prev, form, { photo: message })
      : refused(prev, form, message);
  }
  contentChanged();
  refresh();
  return {
    attempt: (prev.attempt ?? 0) + 1,
    message: parsed.value.publish
      ? "Photo saved. It shows on the event's page once the event is approved."
      : "Photo saved. It stays private until you publish it.",
  };
}

export async function deleteEvent(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireEditor();
  const id = idFrom(form, "eventId");
  if (!id) return refused(prev, form, RELOAD);
  try {
    await deleteEventRow(staff, id);
  } catch (error) {
    return refused(prev, form, failure(error, "The event couldn't be deleted. Try again."));
  }
  contentChanged();
  redirect("/admin/content/events?deleted=1");
}
