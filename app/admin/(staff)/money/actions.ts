"use server";

import { redirect } from "next/navigation";
import { refresh, updateTag } from "next/cache";
import { canApproveEntry, canCheckReconciliation, canEnterMoney } from "@/lib/auth/roles";
import { requireStaff, type Staff } from "@/lib/auth/staff";
import { getDb } from "@/lib/db";
import { LAST_UPDATED_TAG } from "@/lib/last-updated.server";
import {
  addReceipt,
  approveEntry as approveEntryRow,
  approveReceipt as approveReceiptRow,
  checkReconciliation as checkReconciliationRow,
  createCorrection,
  createEntry as createEntryRow,
  getDonorOptions,
  getProjectOptions,
  importEntries,
  prepareReconciliation as prepareReconciliationRow,
  RedactionLocked,
  refusalMessage,
  saveRedaction as saveRedactionRow,
} from "@/lib/money-admin.server";
import {
  BUCKETS,
  dominicaToday,
  parseAmount,
  parseCorrection,
  parseEntry,
  parseReconcileMonth,
  type Bucket,
  type EntryFields,
} from "@/lib/money-entry";
import { previewImport, type ImportPreview } from "@/lib/money-import";
import { PUBLIC_DATA_TAG } from "@/lib/public-data";
import { parseBoxes } from "@/lib/redaction";
import { cleanImage, cleanStatement, UploadProblem } from "@/lib/upload-images";

// Every action checks the role itself (never trust that a button was shown), and the
// database checks the money rules again. There is no edit or delete action for an entry.

export type MoneyFormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
  /** Bumped on every reply, so the form remounts with the values kept. */
  attempt?: number;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function text(form: FormData, name: string): string {
  const v = form.get(name);
  return typeof v === "string" ? v : "";
}

function id(form: FormData, name: string): string | null {
  const v = text(form, name);
  return UUID.test(v) ? v : null;
}

function file(form: FormData, name: string): File | null {
  const v = form.get(name);
  return v instanceof File && v.size > 0 ? v : null;
}

/** For money in and out, receipts and bank checks: admin or treasurer only. */
async function requireMoneyEntry(): Promise<Staff> {
  const staff = await requireStaff("money");
  if (!canEnterMoney(staff.roles)) redirect("/admin/money?denied=entry");
  return staff;
}

/** Public pages read approved money through a cache: drop it at once. */
function publicMoneyChanged() {
  updateTag(PUBLIC_DATA_TAG);
  updateTag(LAST_UPDATED_TAG);
}

function failure(error: unknown, fallback: string): string {
  const reason = refusalMessage(error);
  if (reason) return reason;
  if (error instanceof UploadProblem || error instanceof RedactionLocked) return error.message;
  console.error(fallback, error);
  return fallback;
}

const ENTRY_FIELDS = [
  "direction",
  "bucket",
  "project",
  "occurredOn",
  "method",
  "currency",
  "amount",
  "fxRate",
  "fees",
  "category",
  "description",
  "donorChoice",
  "donorName",
  "donorLocation",
  "donorCountry",
  "donorVillage",
  "donorContact",
  "showName",
  "consentOn",
  "payeeKind",
  "payeeName",
  "workers",
  "days",
] as const satisfies readonly (keyof EntryFields)[];

// ---------------------------------------------------------------------------
// New entry
// ---------------------------------------------------------------------------

export async function createEntry(prev: MoneyFormState, form: FormData): Promise<MoneyFormState> {
  const staff = await requireMoneyEntry();
  const attempt = (prev.attempt ?? 0) + 1;
  const values = Object.fromEntries(ENTRY_FIELDS.map((k) => [k, text(form, k)]));
  const today = dominicaToday();
  const [projects, donors] = await Promise.all([getProjectOptions(), getDonorOptions(today)]);
  const parsed = parseEntry(values, {
    today,
    projects,
    donorIds: new Set(donors.map((d) => d.id)),
  });
  const photo = file(form, "receipt");
  if (!parsed.ok) {
    return {
      attempt,
      values,
      fieldErrors: {
        ...parsed.errors,
        ...(photo ? { receipt: "Choose the receipt photo again (files aren't kept)." } : {}),
      },
    };
  }

  let number: number;
  try {
    const receipt = photo ? await cleanImage(Buffer.from(await photo.arrayBuffer())) : null;
    ({ number } = await createEntryRow(staff, parsed.value, receipt));
  } catch (error) {
    const message = failure(error, "The entry couldn't be saved. Nothing was recorded. Try again.");
    return error instanceof UploadProblem
      ? { attempt, values, fieldErrors: { receipt: message } }
      : { attempt, values, error: message };
  }
  redirect(`/admin/money/entries/${number}?saved=1`);
}

// ---------------------------------------------------------------------------
// Corrections
// ---------------------------------------------------------------------------

export async function correctEntry(prev: MoneyFormState, form: FormData): Promise<MoneyFormState> {
  const staff = await requireMoneyEntry();
  const attempt = (prev.attempt ?? 0) + 1;
  const originalId = id(form, "entryId");
  const values = {
    correctAmount: text(form, "correctAmount"),
    reason: text(form, "reason"),
    occurredOn: text(form, "occurredOn"),
  };
  if (!originalId) return { attempt, values, error: "Something went wrong. Reload the page." };

  const original = await getDb().transaction.findUnique({
    where: { id: originalId },
    select: {
      correctionOfId: true,
      amountCents: true,
      corrections: { select: { amountCents: true } },
    },
  });
  if (!original || original.correctionOfId) {
    return { attempt, values, error: "Correct the original entry, not a correction." };
  }
  const currentCents =
    original.amountCents + original.corrections.reduce((s, c) => s + c.amountCents, 0);
  const parsed = parseCorrection(values, { today: dominicaToday(), currentCents });
  if (!parsed.ok) return { attempt, values, fieldErrors: parsed.errors };

  let number: number;
  try {
    ({ number } = await createCorrection(staff, originalId, parsed.value));
  } catch (error) {
    return {
      attempt,
      values,
      error: failure(error, "The correction couldn't be saved. Try again."),
    };
  }
  redirect(`/admin/money/entries/${number}?saved=1`);
}

// ---------------------------------------------------------------------------
// Receipts
// ---------------------------------------------------------------------------

export type SimpleState = { error?: string; message?: string };

export async function uploadReceipt(_prev: SimpleState, form: FormData): Promise<SimpleState> {
  const staff = await requireMoneyEntry();
  const entryId = id(form, "entryId");
  const photo = file(form, "receipt");
  if (!entryId) return { error: "Something went wrong. Reload the page." };
  if (!photo) return { error: "Choose a photo of the receipt first." };
  try {
    await addReceipt(staff, entryId, await cleanImage(Buffer.from(await photo.arrayBuffer())));
  } catch (error) {
    return { error: failure(error, "The receipt couldn't be saved. Try again.") };
  }
  refresh();
  return { message: "Receipt saved, with its location and camera details removed. Now redact it." };
}

export async function saveRedaction(_prev: SimpleState, form: FormData): Promise<SimpleState> {
  const staff = await requireMoneyEntry();
  const originalId = id(form, "originalId");
  const boxes = parseBoxes(text(form, "boxes"));
  if (!originalId || boxes === null) return { error: "Something went wrong. Reload the page." };
  if (text(form, "checked") !== "yes") {
    return { error: "Tick the box to confirm you checked the whole receipt." };
  }
  const doc = await getDb().document.findUnique({
    where: { id: originalId },
    select: { transaction: { select: { number: true } } },
  });
  if (!doc?.transaction) return { error: "That receipt no longer exists." };
  try {
    await saveRedactionRow(staff, originalId, boxes);
  } catch (error) {
    return { error: failure(error, "The redacted copy couldn't be saved. Try again.") };
  }
  redirect(`/admin/money/entries/${doc.transaction.number}?redacted=1`);
}

// ---------------------------------------------------------------------------
// Approvals
// ---------------------------------------------------------------------------

export async function approveEntry(_prev: SimpleState, form: FormData): Promise<SimpleState> {
  const staff = await requireStaff("money");
  const entryId = id(form, "entryId");
  if (!entryId) return { error: "Something went wrong. Reload the page." };
  const entry = await getDb().transaction.findUnique({
    where: { id: entryId },
    select: { createdById: true, bucket: true, status: true },
  });
  if (!entry || entry.status !== "pending") return { error: "That entry is no longer waiting." };
  // Checked here for a clear message; the database refuses it anyway.
  if (!canApproveEntry(staff, entry)) {
    return {
      error:
        entry.createdById === staff.id
          ? "Nobody can approve an entry they created. Ask someone else."
          : "Your role can't approve this entry.",
    };
  }
  let number: number;
  try {
    ({ number } = await approveEntryRow(staff, entryId));
  } catch (error) {
    return { error: failure(error, "The approval couldn't be saved. Try again.") };
  }
  publicMoneyChanged();
  redirect(`/admin/money/entries/${number}?approved=1`);
}

export async function approveReceipt(_prev: SimpleState, form: FormData): Promise<SimpleState> {
  const staff = await requireStaff("money");
  const documentId = id(form, "documentId");
  if (!documentId) return { error: "Something went wrong. Reload the page." };
  let number: number | undefined;
  try {
    number = (await approveReceiptRow(staff, documentId)).transaction?.number;
  } catch (error) {
    return { error: failure(error, "The receipt couldn't be approved. Try again.") };
  }
  publicMoneyChanged();
  redirect(number ? `/admin/money/entries/${number}?receipt=1` : "/admin/money");
}

// ---------------------------------------------------------------------------
// Bank checks
// ---------------------------------------------------------------------------

export async function prepareReconciliation(
  prev: MoneyFormState,
  form: FormData,
): Promise<MoneyFormState> {
  const staff = await requireMoneyEntry();
  const attempt = (prev.attempt ?? 0) + 1;
  const values = {
    bucket: text(form, "bucket"),
    month: text(form, "month"),
    bankBalance: text(form, "bankBalance"),
    explanation: text(form, "explanation"),
  };
  const errors: Record<string, string> = {};
  const bucket = (BUCKETS as readonly string[]).includes(values.bucket)
    ? (values.bucket as Bucket)
    : null;
  if (!bucket) errors.bucket = "Choose the books.";
  const month = parseReconcileMonth(values.month, dominicaToday());
  if (!month) errors.month = "Choose a month that has ended.";
  const bank = parseAmount(values.bankBalance, { allowNegative: true });
  if (bank === null)
    errors.bankBalance = "Enter the closing balance from the statement, like 1,706.50.";
  const explanation = values.explanation.trim().replace(/\s+/g, " ") || null;
  if (explanation && explanation.length > 2000)
    errors.explanation = "Use 2,000 characters or fewer.";
  if (Object.keys(errors).length) return { attempt, values, fieldErrors: errors };

  try {
    const upload = file(form, "statement");
    const statement = upload ? await cleanStatement(Buffer.from(await upload.arrayBuffer())) : null;
    const draft = await prepareReconciliationRow(staff, {
      bucket: bucket!,
      month: month!,
      bankBalanceCents: bank!,
      explanation,
      statement,
    });
    if (draft.differenceCents !== 0 && !explanation) {
      // Can't happen (the database refuses it), but keep the message clear if it does.
      return { attempt, values, fieldErrors: { explanation: "Explain the difference." } };
    }
  } catch (error) {
    const detail = `${(error as Error)?.message ?? ""} ${JSON.stringify((error as { meta?: unknown })?.meta ?? {})}`;
    if (/rec_draft_difference_explained/.test(detail)) {
      return {
        attempt,
        values,
        fieldErrors: {
          explanation: "The bank and the books don't match. Explain the difference.",
        },
      };
    }
    return {
      attempt,
      values,
      error: failure(error, "The bank check couldn't be saved. Try again."),
    };
  }
  redirect("/admin/money/reconcile?prepared=1");
}

export async function checkReconciliation(
  _prev: SimpleState,
  form: FormData,
): Promise<SimpleState> {
  const staff = await requireStaff("money");
  const draftId = id(form, "draftId");
  if (!draftId) return { error: "Something went wrong. Reload the page." };
  const draft = await getDb().reconciliationDraft.findUnique({
    where: { id: draftId },
    select: { preparedById: true, bucket: true },
  });
  if (!draft) return { error: "That bank check no longer exists." };
  if (!canCheckReconciliation(staff, draft)) {
    return {
      error:
        draft.preparedById === staff.id
          ? "You prepared this bank check, so someone else must check it."
          : "Your role can't check these books.",
    };
  }
  try {
    await checkReconciliationRow(staff, draftId);
  } catch (error) {
    return { error: failure(error, "The bank check couldn't be saved. Try again.") };
  }
  publicMoneyChanged();
  redirect("/admin/money/reconcile?checked=1");
}

// ---------------------------------------------------------------------------
// Spreadsheet import
// ---------------------------------------------------------------------------

export type ImportState = {
  error?: string;
  csv?: string;
  fileName?: string;
  preview?: ImportPreview;
  imported?: number[];
};

async function importContext() {
  const today = dominicaToday();
  return { today, projects: await getProjectOptions() };
}

export async function previewSpreadsheet(_prev: ImportState, form: FormData): Promise<ImportState> {
  await requireMoneyEntry();
  const upload = file(form, "spreadsheet");
  if (!upload) return { error: "Choose a CSV file first. In Excel: File, Save As, CSV UTF-8." };
  if (upload.size > 512 * 1024)
    return { error: "That file is too big. Import 500 rows or fewer at a time." };
  const csv = await upload.text();
  return { csv, fileName: upload.name, preview: previewImport(csv, await importContext()) };
}

export async function importSpreadsheet(_prev: ImportState, form: FormData): Promise<ImportState> {
  const staff = await requireMoneyEntry();
  const csv = text(form, "csv");
  // Read and check again: what was previewed is never trusted as it came back.
  const preview = previewImport(csv, await importContext());
  if (!preview.ok || preview.invalid > 0) {
    return { csv, preview, error: "Fix the rows marked below, then upload the file again." };
  }
  try {
    const numbers = await importEntries(
      staff,
      preview.rows.map((r) => (r.result.ok ? r.result.value : null)).filter((v) => v !== null),
    );
    refresh();
    return { imported: numbers };
  } catch (error) {
    return {
      csv,
      preview,
      error: failure(error, "The import couldn't be saved. Nothing was added."),
    };
  }
}
