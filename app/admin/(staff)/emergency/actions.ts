"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { requireStaff } from "@/lib/auth/staff";
import { isEmergencyStatus, parseEmergencyItem } from "@/lib/emergency";
import {
  createEmergencyItem as createItemRow,
  deleteEmergencyItem as deleteItemRow,
  emergencyRefusal,
  saveEmergencyItem as saveItemRow,
  setEmergencyStatus as setStatusRow,
  setupReliefProject as setupReliefRow,
} from "@/lib/emergency.server";
import {
  contentChanged,
  failure,
  idFrom,
  invalid,
  refused,
  RELOAD,
} from "../_components/action-helpers";
import type { FormState } from "../_components/form-bits";

// The emergency page's items and the Relief project. Admin or editor (requireStaff
// "emergency"); the database checks the same (content_editors_only).

const explain = (error: unknown, fallback: string) =>
  emergencyRefusal(error) ?? failure(error, fallback);

export async function createEmergencyItem(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("emergency");
  const parsed = parseEmergencyItem(form);
  if (!parsed.ok) return invalid(prev, form, parsed.errors);
  try {
    await createItemRow(staff, parsed.value);
  } catch (error) {
    return refused(prev, form, explain(error, "It couldn't be saved. Try again."));
  }
  contentChanged();
  redirect(`/admin/emergency?saved=1#${parsed.value.kind}`);
}

export async function saveEmergencyItem(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("emergency");
  const id = idFrom(form, "itemId");
  if (!id) return refused(prev, form, RELOAD);
  const parsed = parseEmergencyItem(form);
  if (!parsed.ok) return invalid(prev, form, parsed.errors);
  try {
    await saveItemRow(staff, id, parsed.value);
  } catch (error) {
    return refused(prev, form, explain(error, "It couldn't be saved. Try again."));
  }
  contentChanged();
  refresh();
  return { attempt: (prev.attempt ?? 0) + 1, message: "Saved. The emergency page shows it now." };
}

/** The quick status change on the list. */
export async function setEmergencyStatus(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("emergency");
  const id = idFrom(form, "itemId");
  const raw = form.get("status");
  const status = raw === "" || raw === "unknown" ? null : raw;
  if (!id || (status !== null && !isEmergencyStatus(status))) return refused(prev, form, RELOAD);
  try {
    await setStatusRow(staff, id, status);
  } catch (error) {
    return refused(prev, form, explain(error, "The status couldn't be saved. Try again."));
  }
  contentChanged();
  refresh();
  return { attempt: (prev.attempt ?? 0) + 1, message: "Status saved." };
}

export async function deleteEmergencyItem(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("emergency");
  const id = idFrom(form, "itemId");
  if (!id) return refused(prev, form, RELOAD);
  try {
    await deleteItemRow(staff, id);
  } catch (error) {
    return refused(prev, form, explain(error, "It couldn't be deleted. Try again."));
  }
  contentChanged();
  redirect("/admin/emergency?deleted=1");
}

export async function setupReliefProject(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("emergency");
  try {
    await setupReliefRow(staff);
  } catch (error) {
    return refused(prev, form, explain(error, "The Relief project couldn't be set up. Try again."));
  }
  contentChanged();
  // The button is replaced by the project, so the confirmation goes on the page itself.
  redirect("/admin/emergency?relief=1#relief-heading");
}
