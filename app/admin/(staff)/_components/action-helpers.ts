import "server-only";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { safeAdminPath } from "@/lib/auth/forms";
import { contentRefusal, NotYours } from "@/lib/content-admin.server";
import { formValues, isUuid } from "@/lib/content-admin";
import { LAST_UPDATED_TAG } from "@/lib/last-updated.server";
import { PUBLIC_DATA_TAG } from "@/lib/public-data";
import { cleanImage, UploadProblem, type CleanImage } from "@/lib/upload-images";
import { cleanPdf } from "@/lib/upload-pdf";
import type { FormState } from "./form-bits";

// Helpers for the content admin's Server Actions (not actions themselves).

export function idFrom(form: FormData, name: string): string | null {
  const v = form.get(name);
  return isUuid(v) ? v : null;
}

export function fileFrom(form: FormData, name: string): File | null {
  const v = form.get(name);
  return v instanceof File && v.size > 0 ? v : null;
}

export async function photoFrom(form: FormData, name = "photo"): Promise<CleanImage | null> {
  const f = fileFrom(form, name);
  return f ? cleanImage(Buffer.from(await f.arrayBuffer())) : null;
}

export async function pdfFrom(form: FormData, name = "file"): Promise<Buffer | null> {
  const f = fileFrom(form, name);
  return f ? cleanPdf(Buffer.from(await f.arrayBuffer())) : null;
}

/** Public pages read this data through a cache: drop it at once. */
export function contentChanged() {
  updateTag(PUBLIC_DATA_TAG);
  updateTag(LAST_UPDATED_TAG);
}

/** A refusal or problem in plain words (and logged when it is unexpected). */
export function failure(error: unknown, fallback: string): string {
  const reason = contentRefusal(error);
  if (reason) return reason;
  if (error instanceof UploadProblem || error instanceof NotYours) return error.message;
  console.error(fallback, error);
  return fallback;
}

/** The reply for a form with problems: the values are sent back so nothing is lost. */
export function invalid(
  prev: FormState,
  form: FormData,
  fieldErrors: Record<string, string>,
  hasFile = false,
): FormState {
  return {
    attempt: (prev.attempt ?? 0) + 1,
    values: formValues(form),
    fieldErrors: hasFile
      ? { ...fieldErrors, photo: fieldErrors.photo ?? "Choose the file again (files aren't kept)." }
      : fieldErrors,
  };
}

export function refused(prev: FormState, form: FormData, error: string): FormState {
  return { attempt: (prev.attempt ?? 0) + 1, values: formValues(form), error };
}

export const RELOAD = "Something went wrong. Reload the page and try again.";

/** Page notices after a change that removes or swaps its own button (see notice.tsx). */
export const NOTICES = {
  ticked: "Milestone ticked done. The progress bar has moved.",
  reopened: "Milestone marked not done.",
  "milestone-deleted": "Milestone deleted.",
  "action-deleted": "Advocacy action deleted.",
  published: "Published: it shows on the website now.",
  hidden: "Hidden: it is private again.",
  deleted: "Deleted.",
  "signup-added": "Marked as added to the WhatsApp broadcast list.",
  "signup-stopped": "Stopped: they get no more news.",
  "event-approved": "Approved: the event is on the calendar now.",
  contacted: "Recorded: someone got in touch with them.",
  "photo-removed": "The photo is removed for good.",
} as const;

export type NoticeCode = keyof typeof NOTICES;

/** Back to the page the form came from (an /admin path only), showing a notice. */
export function backWithNotice(form: FormData, fallback: string, code: NoticeCode): never {
  const back = safeAdminPath(form.get("returnTo"), fallback).split(/[?#]/)[0];
  redirect(`${back}?notice=${code}`);
}
