"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth/staff";
import { parseCheckOutcome } from "@/lib/emergency";
import {
  deleteCheckRequest as deleteCheckRow,
  emergencyRefusal,
  recordCheckOutcome as recordOutcomeRow,
} from "@/lib/emergency.server";
import { failure, idFrom, invalid, refused, RELOAD } from "../_components/action-helpers";
import type { FormState } from "../_components/form-bits";

// "Check on someone" requests: an admin or volunteer records what they found; only the
// admin deletes one. The database checks both (migration *_emergency). Nothing here is
// public, so no public cache needs dropping.

const explain = (error: unknown, fallback: string) =>
  emergencyRefusal(error) ?? failure(error, fallback);

export async function recordCheckOutcome(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("checks");
  const id = idFrom(form, "requestId");
  if (!id) return refused(prev, form, RELOAD);
  const parsed = parseCheckOutcome(form);
  if (!parsed.ok) return invalid(prev, form, parsed.errors);
  try {
    await recordOutcomeRow(staff, id, parsed.value);
  } catch (error) {
    return refused(prev, form, explain(error, "It couldn't be saved. Try again."));
  }
  refresh();
  return {
    attempt: (prev.attempt ?? 0) + 1,
    message: "Saved. Now let the family know what you found.",
  };
}

export async function deleteCheckRequest(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("checks");
  if (!staff.roles.includes("admin")) {
    return refused(prev, form, "Only an admin can delete check requests.");
  }
  const id = idFrom(form, "requestId");
  if (!id) return refused(prev, form, RELOAD);
  try {
    await deleteCheckRow(staff, id);
  } catch (error) {
    return refused(prev, form, explain(error, "It couldn't be deleted. Try again."));
  }
  redirect("/admin/checks?deleted=1");
}
