"use server";

import { requireStaff } from "@/lib/auth/staff";
import { adminConfirmWhatsApp, adminDelete, adminStop } from "@/lib/news.server";
import { backWithNotice, failure, idFrom, refused, RELOAD } from "../_components/action-helpers";
import type { FormState } from "../_components/form-bits";

// News sign-ups (admin only). The database checks the same: only an admin confirms a
// WhatsApp number, stops someone's news for them, or deletes a sign-up (*_news migration).
// Nothing here is public, so no public cache needs dropping.

const BACK = "/admin/subscribers";

export async function markWhatsAppAdded(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("subscribers");
  const id = idFrom(form, "subscriberId");
  if (!id) return refused(prev, form, RELOAD);
  try {
    await adminConfirmWhatsApp(staff.id, id);
  } catch (error) {
    return refused(prev, form, failure(error, "It couldn't be saved. Try again."));
  }
  backWithNotice(form, BACK, "signup-added");
}

export async function stopSignup(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("subscribers");
  const id = idFrom(form, "subscriberId");
  if (!id) return refused(prev, form, RELOAD);
  try {
    await adminStop(staff.id, id);
  } catch (error) {
    return refused(prev, form, failure(error, "It couldn't be saved. Try again."));
  }
  backWithNotice(form, BACK, "signup-stopped");
}

export async function deleteSignup(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("subscribers");
  const id = idFrom(form, "subscriberId");
  if (!id) return refused(prev, form, RELOAD);
  try {
    await adminDelete(staff.id, id);
  } catch (error) {
    return refused(prev, form, failure(error, "It couldn't be deleted. Try again."));
  }
  backWithNotice(form, BACK, "deleted");
}
