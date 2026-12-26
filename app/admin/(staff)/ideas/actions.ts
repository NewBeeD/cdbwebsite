"use server";

import { refresh } from "next/cache";
import { requireStaff } from "@/lib/auth/staff";
import { parseIdeaReview } from "@/lib/get-involved";
import {
  deleteIdea as deleteIdeaRow,
  getInvolvedRefusal,
  reviewIdea,
} from "@/lib/get-involved.server";
import {
  backWithNotice,
  failure,
  idFrom,
  invalid,
  refused,
  RELOAD,
} from "../_components/action-helpers";
import type { FormState } from "../_components/form-bits";

// The ideas box (admin and editors; the database checks the same). Ideas are private, so
// no public cache needs dropping.

const explain = (error: unknown, fallback: string) =>
  getInvolvedRefusal(error) ?? failure(error, fallback);

export async function saveIdeaReview(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("ideas");
  const id = idFrom(form, "ideaId");
  if (!id) return refused(prev, form, RELOAD);
  const parsed = parseIdeaReview(form);
  if (!parsed.ok) return invalid(prev, form, parsed.errors);
  try {
    await reviewIdea(staff, id, parsed.value);
  } catch (error) {
    return refused(prev, form, explain(error, "It couldn't be saved. Try again."));
  }
  refresh();
  return { attempt: (prev.attempt ?? 0) + 1, message: "Saved." };
}

export async function deleteIdea(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("ideas");
  const id = idFrom(form, "ideaId");
  if (!id) return refused(prev, form, RELOAD);
  try {
    await deleteIdeaRow(staff, id);
  } catch (error) {
    return refused(prev, form, explain(error, "It couldn't be deleted. Try again."));
  }
  backWithNotice(form, "/admin/ideas", "deleted");
}
