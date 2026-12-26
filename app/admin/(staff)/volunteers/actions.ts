"use server";

import { requireStaff } from "@/lib/auth/staff";
import {
  deleteVolunteer as deleteVolunteerRow,
  getInvolvedRefusal,
  markVolunteerContacted,
} from "@/lib/get-involved.server";
import { backWithNotice, failure, idFrom, refused, RELOAD } from "../_components/action-helpers";
import type { FormState } from "../_components/form-bits";

// The volunteer list (admin only). The database checks the same: only an admin records
// getting in touch, once, or deletes a sign-up (*_get_involved migration). Nothing here is
// public, so no public cache needs dropping.

const BACK = "/admin/volunteers";
const explain = (error: unknown, fallback: string) =>
  getInvolvedRefusal(error) ?? failure(error, fallback);

export async function markContacted(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("volunteers");
  const id = idFrom(form, "volunteerId");
  if (!id) return refused(prev, form, RELOAD);
  try {
    await markVolunteerContacted(staff, id);
  } catch (error) {
    return refused(prev, form, explain(error, "It couldn't be saved. Try again."));
  }
  backWithNotice(form, BACK, "contacted");
}

export async function deleteVolunteer(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("volunteers");
  const id = idFrom(form, "volunteerId");
  if (!id) return refused(prev, form, RELOAD);
  try {
    await deleteVolunteerRow(staff, id);
  } catch (error) {
    return refused(prev, form, explain(error, "It couldn't be deleted. Try again."));
  }
  backWithNotice(form, BACK, "deleted");
}
