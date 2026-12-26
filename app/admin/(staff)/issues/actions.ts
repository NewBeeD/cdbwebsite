"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth/staff";
import {
  deleteIssue as deleteIssueRow,
  getIssueAdmin,
  getInvolvedRefusal,
  moderateIssue,
  removeIssuePhoto as removeIssuePhotoRow,
} from "@/lib/get-involved.server";
import { parseIssueModeration } from "@/lib/issues";
import {
  backWithNotice,
  contentChanged,
  failure,
  invalid,
  refused,
  RELOAD,
} from "../_components/action-helpers";
import type { FormState } from "../_components/form-bits";

// Reported problems (admin and editors; the database checks the same). Publishing, a
// status change or a photo going public changes the public Issues list, so the public
// caches are dropped.

const explain = (error: unknown, fallback: string) =>
  getInvolvedRefusal(error) ?? failure(error, fallback);

async function issueFrom(form: FormData) {
  const n = Number(form.get("issueNumber"));
  return Number.isSafeInteger(n) ? getIssueAdmin(n) : null;
}

export async function saveIssue(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("issues");
  const issue = await issueFrom(form);
  if (!issue) return refused(prev, form, RELOAD);
  const parsed = parseIssueModeration(form, issue.photoPath !== null);
  if (!parsed.ok) return invalid(prev, form, parsed.errors);
  try {
    await moderateIssue(staff, issue.id, parsed.value);
  } catch (error) {
    return refused(prev, form, explain(error, "It couldn't be saved. Try again."));
  }
  contentChanged();
  refresh();
  return {
    attempt: (prev.attempt ?? 0) + 1,
    message: parsed.value.published
      ? "Saved. It shows on the public Issues list."
      : "Saved. It is still hidden from the public.",
  };
}

export async function removeIssuePhoto(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("issues");
  const issue = await issueFrom(form);
  if (!issue) return refused(prev, form, RELOAD);
  try {
    await removeIssuePhotoRow(staff, issue.id);
  } catch (error) {
    return refused(prev, form, explain(error, "It couldn't be removed. Try again."));
  }
  contentChanged();
  backWithNotice(form, `/admin/issues/${issue.number}`, "photo-removed");
}

export async function deleteIssue(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("issues");
  const issue = await issueFrom(form);
  if (!issue) return refused(prev, form, RELOAD);
  try {
    await deleteIssueRow(staff, issue.id);
  } catch (error) {
    return refused(prev, form, explain(error, "It couldn't be deleted. Try again."));
  }
  contentChanged();
  redirect("/admin/issues?notice=deleted");
}
