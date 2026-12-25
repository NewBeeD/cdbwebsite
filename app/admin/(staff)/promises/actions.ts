"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth/staff";
import { parsePastPromise, parsePromise } from "@/lib/promises";
import {
  createPastPromise as createPastRow,
  createPromise as createPromiseRow,
  deletePastPromise as deletePastRow,
  getPromiseAdmin,
  promiseProjectOptions,
  promiseRefusal,
  savePastPromise as savePastRow,
  savePromise as savePromiseRow,
  sourceDocumentOptions,
} from "@/lib/promises.server";
import {
  contentChanged,
  failure,
  idFrom,
  invalid,
  refused,
  RELOAD,
} from "../_components/action-helpers";
import type { FormState } from "../_components/form-bits";

// The promise tracker and the record of past government promises. Admin or editor
// (requireStaff "promises"); the database checks the same (content_editors_only) and keeps
// every promise's history itself.

const explain = (error: unknown, fallback: string) =>
  promiseRefusal(error) ?? failure(error, fallback);

const projectIds = async () => new Set((await promiseProjectOptions()).map((p) => p.id));
const documentIds = async () => new Set((await sourceDocumentOptions()).map((d) => d.id));

export async function createPromise(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("promises");
  const parsed = parsePromise(form, { projectIds: await projectIds() });
  if (!parsed.ok) return invalid(prev, form, parsed.errors);
  let id: string;
  try {
    ({ id } = await createPromiseRow(staff, parsed.value));
  } catch (error) {
    return refused(prev, form, explain(error, "The promise couldn't be saved. Try again."));
  }
  contentChanged();
  redirect(`/admin/promises/${id}?added=1`);
}

export async function savePromise(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("promises");
  const id = idFrom(form, "promiseId");
  if (!id) return refused(prev, form, RELOAD);
  const existing = await getPromiseAdmin(id);
  if (!existing) return refused(prev, form, RELOAD);
  const parsed = parsePromise(form, {
    existingSlug: existing.slug,
    projectIds: await projectIds(),
  });
  if (!parsed.ok) return invalid(prev, form, parsed.errors);
  try {
    await savePromiseRow(staff, id, parsed.value);
  } catch (error) {
    return refused(prev, form, explain(error, "The promise couldn't be saved. Try again."));
  }
  contentChanged();
  refresh();
  return {
    attempt: (prev.attempt ?? 0) + 1,
    message: "Saved. The promise tracker shows it now, and its history records the change.",
  };
}

export async function createPastPromise(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("promises");
  const parsed = parsePastPromise(form, { documentIds: await documentIds() });
  if (!parsed.ok) return invalid(prev, form, parsed.errors);
  try {
    await createPastRow(staff, parsed.value);
  } catch (error) {
    return refused(prev, form, explain(error, "The entry couldn't be saved. Try again."));
  }
  contentChanged();
  redirect("/admin/promises/past?saved=1");
}

export async function savePastPromise(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("promises");
  const id = idFrom(form, "pastId");
  if (!id) return refused(prev, form, RELOAD);
  const parsed = parsePastPromise(form, { documentIds: await documentIds() });
  if (!parsed.ok) return invalid(prev, form, parsed.errors);
  try {
    await savePastRow(staff, id, parsed.value);
  } catch (error) {
    return refused(prev, form, explain(error, "The entry couldn't be saved. Try again."));
  }
  contentChanged();
  refresh();
  return { attempt: (prev.attempt ?? 0) + 1, message: "Saved. The record shows it now." };
}

export async function deletePastPromise(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("promises");
  const id = idFrom(form, "pastId");
  if (!id) return refused(prev, form, RELOAD);
  try {
    await deletePastRow(staff, id);
  } catch (error) {
    return refused(prev, form, explain(error, "The entry couldn't be deleted. Try again."));
  }
  contentChanged();
  redirect("/admin/promises/past?deleted=1");
}
