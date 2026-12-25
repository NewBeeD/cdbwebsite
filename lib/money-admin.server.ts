import "server-only";
import { randomUUID } from "node:crypto";
import { getDb, withActor, type DbTx } from "./db";
import { canApproveEntry, canEnterMoney, type Role } from "./auth/roles";
import type { Staff } from "./auth/staff";
import { downloadFile, removeFiles, uploadFile } from "./files.server";
import type { Bucket, CorrectionInput, EntryInput } from "./money-entry";
import type { Box } from "./redaction";
import { burnBoxes, type CleanImage } from "./upload-images";

// The admin money section's reads and writes. Every write runs through withActor (so the
// audit log names the person) and leaves the rules to the database: these functions never
// update or delete a money entry. Callers have already passed requireStaff("money").

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);

// ---------------------------------------------------------------------------
// Database refusals, in plain words
// ---------------------------------------------------------------------------

/** Messages our triggers raise (prisma/migrations). They are written to be shown as they are. */
const OUR_MESSAGES = [
  /Nobody can [^."\n]+/,
  /Redact every receipt[^."\n]+/,
  /You redacted a receipt[^."\n]+/,
  /Only an active [^."\n]+/,
  /Fund [a-z ]+ must be approved by a Fund board member/,
  /Fund reconciliations must be checked by a Fund board member/,
  /The books for this month changed[^."\n]+/,
  /A newer bank check was prepared[^."\n]+/,
  /That month is [^."\n]+/,
  /Money entries cannot be changed[^."\n]+/,
  /A correction must be [^."\n]+/,
  /A receipt is kept as uploaded[^."\n]+/,
  /Receipts of approved entries are kept[^."\n]+/,
  /A monthly report is made once[^."\n]+/,
  /A report is saved by[^."\n]+/,
  /A published monthly report is kept as made[^."\n]+/,
  /Relief money goes in the restricted books/,
  /Money for a project goes in [^."\n]+/,
  /A project's books can't change [^."\n]+/,
];

/** The database's reason, if it is one of ours, else null (log the rest). */
export function refusalMessage(error: unknown): string | null {
  const parts: string[] = [];
  let e: unknown = error;
  for (let i = 0; e && i < 5; i++) {
    if (e instanceof Error) parts.push(e.message);
    const meta = (e as { meta?: unknown }).meta;
    if (meta) parts.push(JSON.stringify(meta));
    e = (e as { cause?: unknown }).cause;
  }
  const text = parts.join(" ");
  for (const pattern of OUR_MESSAGES) {
    const m = pattern.exec(text);
    if (m) return `${m[0].trim()}.`;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Choices for the forms
// ---------------------------------------------------------------------------

export type ProjectOption = { id: string; slug: string; name: string; bucket: Bucket };
export type DonorOption = {
  id: string;
  name: string;
  location: "local" | "diaspora";
  country: string;
  named: boolean;
};

export async function getProjectOptions(): Promise<ProjectOption[]> {
  return getDb().project.findMany({
    orderBy: { name: "asc" },
    select: { id: true, slug: true, name: true, bucket: true },
  });
}

export async function getDonorOptions(today: string): Promise<DonorOption[]> {
  const donors = await getDb().donor.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      location: true,
      country: true,
      consents: {
        where: {
          purpose: "name",
          givenOn: { lte: day(today) },
          OR: [{ withdrawnOn: null }, { withdrawnOn: { gt: day(today) } }],
        },
        select: { id: true },
        take: 1,
      },
    },
  });
  return donors.map(({ consents, ...d }) => ({ ...d, named: consents.length > 0 }));
}

// ---------------------------------------------------------------------------
// New entries, corrections and receipts
// ---------------------------------------------------------------------------

async function storeReceipt(
  tx: DbTx,
  staff: Staff,
  transactionId: string,
  image: CleanImage,
  path: string,
  redactedFromId: string | null = null,
) {
  return tx.document.create({
    data: {
      kind: "receipt",
      title: redactedFromId ? "Receipt (redacted)" : "Receipt (original, private)",
      storagePath: path,
      mimeType: image.mimeType,
      transactionId,
      redactedFromId,
      uploadedById: staff.id,
    },
    select: { id: true },
  });
}

const receiptPath = (transactionId: string, kind: "original" | "redacted") =>
  `receipts/${transactionId}/${randomUUID()}-${kind}.jpg`;

/**
 * Save a new pending entry (with a new donor and their name permission, if given) and its
 * receipt photo. The photo is uploaded first and removed again if the entry can't be saved.
 */
export async function createEntry(
  staff: Staff,
  input: EntryInput,
  receipt: CleanImage | null,
): Promise<{ number: number }> {
  const id = randomUUID();
  const path = receipt ? receiptPath(id, "original") : null;
  if (receipt && path) await uploadFile(path, receipt.data, receipt.mimeType);
  try {
    return await withActor(staff.id, async (tx) => {
      const donorId = await resolveDonor(tx, staff, input);
      const created = await tx.transaction.create({
        data: { id, ...entryData(input), donorId, createdById: staff.id },
        select: { number: true },
      });
      if (receipt && path) await storeReceipt(tx, staff, id, receipt, path);
      return created;
    });
  } catch (error) {
    if (path) await removeFiles([path]);
    throw error;
  }
}

function entryData(input: EntryInput) {
  const payee = input.payee;
  return {
    direction: input.direction,
    bucket: input.bucket,
    occurredOn: day(input.occurredOn),
    amountCents: input.amountCents,
    feesCents: input.feesCents,
    originalCurrency: input.currency,
    originalAmountMinor: input.currency === "XCD" ? input.amountCents : input.originalAmountMinor,
    fxRate: input.fxRate,
    method: input.method,
    isEstimate: input.isEstimate,
    category: input.category,
    description: input.description,
    projectId: input.projectId,
    payeeKind: payee?.kind ?? null,
    payeeName: payee && payee.kind !== "workers" ? payee.name : null,
    workersCount: payee?.kind === "workers" ? payee.count : null,
    workDays: payee?.kind === "workers" ? payee.days : null,
  };
}

/** The donor for a money-in entry: chosen, added, or matched by name (spreadsheet import). */
async function resolveDonor(
  tx: DbTx,
  staff: Staff,
  input: EntryInput,
  matchByName = false,
): Promise<string | null> {
  const choice = input.donor;
  if (input.direction !== "in" || choice.kind === "none") return null;
  let donorId: string;
  if (choice.kind === "existing") {
    donorId = choice.id;
  } else {
    const existing = matchByName
      ? await tx.donor.findFirst({
          where: { name: { equals: choice.name, mode: "insensitive" } },
          select: { id: true },
        })
      : null;
    donorId =
      existing?.id ??
      (
        await tx.donor.create({
          data: {
            name: choice.name,
            location: choice.location,
            country: choice.country,
            village: choice.village,
            contact: choice.contact,
          },
          select: { id: true },
        })
      ).id;
  }
  if (input.nameConsentOn) {
    const donor = await tx.donor.findUniqueOrThrow({ where: { id: donorId } });
    await tx.consent.create({
      data: {
        purpose: "name",
        subjectName: donor.name,
        givenBy: donor.name,
        donorId,
        givenOn: day(input.nameConsentOn),
        notes: "Recorded with a money entry: agreed to be named on the website.",
        recordedById: staff.id,
      },
    });
  }
  return donorId;
}

/** Many pending entries at once (spreadsheet import), all or nothing. */
export async function importEntries(
  staff: Staff,
  inputs: readonly EntryInput[],
): Promise<number[]> {
  return withActor(staff.id, async (tx) => {
    const numbers: number[] = [];
    for (const input of inputs) {
      const donorId = await resolveDonor(tx, staff, input, true);
      const created = await tx.transaction.create({
        data: { ...entryData(input), donorId, createdById: staff.id },
        select: { number: true },
      });
      numbers.push(created.number);
    }
    return numbers;
  });
}

/** A correction: a new pending entry linked to the original, never a change to it. */
export async function createCorrection(
  staff: Staff,
  originalId: string,
  input: CorrectionInput,
): Promise<{ number: number }> {
  return withActor(staff.id, async (tx) => {
    const o = await tx.transaction.findUniqueOrThrow({ where: { id: originalId } });
    return tx.transaction.create({
      data: {
        direction: o.direction,
        bucket: o.bucket,
        occurredOn: day(input.occurredOn),
        amountCents: input.adjustmentCents,
        feesCents: 0,
        originalCurrency: "XCD",
        originalAmountMinor: input.adjustmentCents,
        fxRate: "1",
        method: o.method,
        isEstimate: o.isEstimate,
        category: o.category,
        description: input.description,
        projectId: o.projectId,
        donorId: o.donorId,
        payeeKind: o.payeeKind,
        payeeName: o.payeeName,
        workersCount: o.workersCount,
        workDays: o.workDays,
        correctionOfId: o.id,
        createdById: staff.id,
      },
      select: { number: true },
    });
  });
}

/** Add a receipt photo to an existing entry (it still needs redacting). */
export async function addReceipt(staff: Staff, transactionId: string, image: CleanImage) {
  const path = receiptPath(transactionId, "original");
  await uploadFile(path, image.data, image.mimeType);
  try {
    await withActor(staff.id, (tx) => storeReceipt(tx, staff, transactionId, image, path));
  } catch (error) {
    await removeFiles([path]);
    throw error;
  }
}

/**
 * The redaction step: burn the boxes into a new copy of the original and save it as the
 * receipt's redacted copy, replacing an earlier copy that hasn't been approved yet.
 * The copy stays private until the entry (or, later, the receipt itself) is approved.
 */
export async function saveRedaction(staff: Staff, originalId: string, boxes: readonly Box[]) {
  const db = getDb();
  const original = await db.document.findUniqueOrThrow({
    where: { id: originalId },
    select: {
      id: true,
      kind: true,
      storagePath: true,
      transactionId: true,
      redactedFromId: true,
      redactions: { select: { id: true, storagePath: true, approvedById: true } },
    },
  });
  if (original.kind !== "receipt" || original.redactedFromId || !original.transactionId) {
    throw new Error("Not an original receipt");
  }
  const previous = original.redactions[0];
  if (previous?.approvedById) {
    throw new RedactionLocked();
  }
  const redacted = await burnBoxes(await downloadFile(original.storagePath), boxes);
  const path = receiptPath(original.transactionId, "redacted");
  await uploadFile(path, redacted.data, redacted.mimeType);
  try {
    await withActor(staff.id, async (tx) => {
      if (previous) await tx.document.delete({ where: { id: previous.id } });
      await storeReceipt(tx, staff, original.transactionId!, redacted, path, original.id);
    });
  } catch (error) {
    await removeFiles([path]);
    throw error;
  }
  if (previous) await removeFiles([previous.storagePath]);
}

export class RedactionLocked extends Error {
  constructor() {
    super("This receipt's redacted copy is already approved and public. It can't be redone.");
  }
}

// ---------------------------------------------------------------------------
// Approvals
// ---------------------------------------------------------------------------

export async function approveEntry(staff: Staff, entryId: string): Promise<{ number: number }> {
  return withActor(staff.id, (tx) =>
    tx.transaction.update({
      where: { id: entryId, status: "pending" },
      // The database sets approved_at from its own clock.
      data: { status: "approved", approvedById: staff.id, approvedAt: new Date() },
      select: { number: true },
    }),
  );
}

export async function approveReceipt(staff: Staff, documentId: string) {
  return withActor(staff.id, (tx) =>
    tx.document.update({
      where: { id: documentId, kind: "receipt", redactedFromId: { not: null }, approvedById: null },
      data: { isPublic: true, approvedById: staff.id, approvedAt: new Date() },
      select: { transaction: { select: { number: true } } },
    }),
  );
}

// ---------------------------------------------------------------------------
// Reads for the pages
// ---------------------------------------------------------------------------

const listSelect = {
  id: true,
  number: true,
  direction: true,
  bucket: true,
  status: true,
  occurredOn: true,
  amountCents: true,
  description: true,
  createdById: true,
  correctionOf: { select: { number: true } },
  createdBy: { select: { displayName: true } },
  project: { select: { name: true } },
  documents: {
    where: { kind: "receipt" as const },
    select: { id: true, redactedFromId: true, approvedById: true },
  },
} as const;

export type EntrySummary = {
  id: string;
  number: number;
  direction: "in" | "out";
  bucket: Bucket;
  status: "pending" | "approved";
  occurredOn: Date;
  amountCents: number;
  description: string;
  createdById: string;
  createdBy: string;
  projectName: string | null;
  correctsNumber: number | null;
  receipts: { originals: number; redacted: number };
};

function toSummary(row: {
  id: string;
  number: number;
  direction: "in" | "out";
  bucket: Bucket;
  status: "pending" | "approved";
  occurredOn: Date;
  amountCents: number;
  description: string;
  createdById: string;
  correctionOf: { number: number } | null;
  createdBy: { displayName: string };
  project: { name: string } | null;
  documents: { id: string; redactedFromId: string | null }[];
}): EntrySummary {
  return {
    id: row.id,
    number: row.number,
    direction: row.direction,
    bucket: row.bucket,
    status: row.status,
    occurredOn: row.occurredOn,
    amountCents: row.amountCents,
    description: row.description,
    createdById: row.createdById,
    createdBy: row.createdBy.displayName,
    projectName: row.project?.name ?? null,
    correctsNumber: row.correctionOf?.number ?? null,
    receipts: {
      originals: row.documents.filter((d) => !d.redactedFromId).length,
      redacted: row.documents.filter((d) => d.redactedFromId).length,
    },
  };
}

export type MoneyOverview = {
  toApprove: EntrySummary[];
  mineWaiting: EntrySummary[];
  othersWaiting: EntrySummary[];
  receiptsToApprove: { id: string; entryNumber: number; description: string }[];
  recent: EntrySummary[];
};

export async function getMoneyOverview(staff: Staff): Promise<MoneyOverview> {
  const db = getDb();
  const pending = await db.transaction.findMany({
    where: { status: "pending" },
    orderBy: [{ occurredOn: "asc" }, { number: "asc" }],
    take: 200,
    select: listSelect,
  });
  const [recent, lateReceipts] = await Promise.all([
    db.transaction.findMany({
      where: { status: "approved" },
      orderBy: { number: "desc" },
      take: 25,
      select: listSelect,
    }),
    db.document.findMany({
      where: {
        kind: "receipt",
        redactedFromId: { not: null },
        approvedById: null,
        transaction: { status: "approved" },
      },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        uploadedById: true,
        transaction: {
          select: { number: true, description: true, bucket: true, createdById: true },
        },
      },
    }),
  ]);
  const summaries = pending.map(toSummary);
  return {
    toApprove: summaries.filter((e) => canApproveEntry(staff, e)),
    mineWaiting: summaries.filter((e) => e.createdById === staff.id),
    othersWaiting: summaries.filter(
      (e) => e.createdById !== staff.id && !canApproveEntry(staff, e),
    ),
    receiptsToApprove: lateReceipts
      .filter(
        (d) =>
          d.transaction &&
          d.uploadedById !== staff.id &&
          canApproveEntry(staff, {
            createdById: d.transaction.createdById,
            bucket: d.transaction.bucket,
          }),
      )
      .map((d) => ({
        id: d.id,
        entryNumber: d.transaction!.number,
        description: d.transaction!.description,
      })),
    recent: recent.map(toSummary),
  };
}

export async function getEntry(number: number) {
  const db = getDb();
  const entry = await db.transaction.findUnique({
    where: { number },
    include: {
      project: { select: { name: true, slug: true } },
      donor: { select: { name: true, location: true } },
      createdBy: { select: { displayName: true } },
      approvedBy: { select: { displayName: true } },
      correctionOf: { select: { id: true, number: true, amountCents: true } },
      corrections: {
        orderBy: { number: "asc" },
        select: { id: true, number: true, amountCents: true, status: true, description: true },
      },
      documents: {
        where: { kind: "receipt" },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          redactedFromId: true,
          uploadedById: true,
          isPublic: true,
          approvedById: true,
          createdAt: true,
          uploadedBy: { select: { displayName: true } },
        },
      },
    },
  });
  if (!entry) return null;

  const originals = entry.documents.filter((d) => !d.redactedFromId);
  const receipts = originals.map((o) => ({
    original: o,
    redacted: entry.documents.find((d) => d.redactedFromId === o.id) ?? null,
  }));
  // What the books will show once everything pending is approved, and what they show now.
  const corrections = entry.corrections;
  const totalCents = entry.amountCents + corrections.reduce((s, c) => s + c.amountCents, 0);
  const approvedTotalCents =
    (entry.status === "approved" ? entry.amountCents : 0) +
    corrections.filter((c) => c.status === "approved").reduce((s, c) => s + c.amountCents, 0);
  return { ...entry, receipts, totalCents, approvedTotalCents };
}

export type EntryDetail = NonNullable<Awaited<ReturnType<typeof getEntry>>>;

/** What stops `staff` approving this entry, in words (empty: they may). */
export function approvalBlockers(staff: Staff, entry: EntryDetail): string[] {
  const reasons: string[] = [];
  if (entry.status !== "pending") return ["It is already approved."];
  if (entry.createdById === staff.id) {
    reasons.push("You made this entry, so someone else must approve it.");
  } else if (!canApproveEntry(staff, entry)) {
    reasons.push(
      entry.bucket === "fund"
        ? "Fund entries are approved by a Fund board member."
        : "Your role doesn't approve money entries.",
    );
  }
  const unredacted = entry.receipts.filter((r) => !r.redacted).length;
  if (unredacted) {
    reasons.push(
      unredacted === 1
        ? "Its receipt needs redacting first."
        : `${unredacted} receipts need redacting first.`,
    );
  }
  if (
    entry.receipts.some(
      (r) => r.redacted && !r.redacted.approvedById && r.redacted.uploadedById === staff.id,
    )
  ) {
    reasons.push("You redacted a receipt on it, so someone else must check and approve it.");
  }
  return reasons;
}

export function canCorrect(roles: readonly Role[], entry: { correctionOfId: string | null }) {
  return canEnterMoney(roles) && !entry.correctionOfId;
}

// ---------------------------------------------------------------------------
// Bank checks
// ---------------------------------------------------------------------------

export async function bookBalanceFor(bucket: Bucket, month: string): Promise<number> {
  const [row] = await getDb().$queryRaw<{ cents: number }[]>`
    SELECT book_balance_cents(${bucket}::bucket, month_end(${month}::date)) AS cents`;
  return Number(row.cents);
}

export async function pendingOnOrBefore(bucket: Bucket, month: string): Promise<number> {
  const [row] = await getDb().$queryRaw<{ n: number }[]>`
    SELECT count(*)::int AS n FROM transactions
    WHERE status = 'pending' AND bucket = ${bucket}::bucket
      AND occurred_on <= month_end(${month}::date)`;
  return row.n;
}

export async function prepareReconciliation(
  staff: Staff,
  input: {
    bucket: Bucket;
    month: string;
    bankBalanceCents: number;
    explanation: string | null;
    statement: { data: Buffer; mimeType: string; ext: string } | null;
  },
) {
  const path = input.statement
    ? `statements/${input.bucket}/${input.month.slice(0, 7)}/${randomUUID()}.${input.statement.ext}`
    : null;
  if (input.statement && path) {
    await uploadFile(path, input.statement.data, input.statement.mimeType);
  }
  try {
    return await withActor(staff.id, async (tx) => {
      const statement =
        input.statement && path
          ? await tx.document.create({
              data: {
                kind: "bank_statement",
                title: `Bank statement, ${input.bucket}, ${input.month.slice(0, 7)} (private)`,
                storagePath: path,
                mimeType: input.statement.mimeType,
                uploadedById: staff.id,
              },
              select: { id: true },
            })
          : null;
      // The database fills in the book balance and the difference itself.
      return tx.reconciliationDraft.create({
        data: {
          bucket: input.bucket,
          month: day(input.month),
          bankBalanceCents: input.bankBalanceCents,
          bookBalanceCents: 0,
          differenceCents: 0,
          explanation: input.explanation,
          statementId: statement?.id ?? null,
          preparedById: staff.id,
        },
        select: { id: true, differenceCents: true },
      });
    });
  } catch (error) {
    if (path) await removeFiles([path]);
    throw error;
  }
}

export async function checkReconciliation(staff: Staff, draftId: string) {
  // Only the draft and the checker count: the database copies every figure from the draft.
  await withActor(
    staff.id,
    (tx) =>
      tx.$executeRaw`
      INSERT INTO reconciliations (draft_id, checked_by, bucket, month, bank_balance_cents,
        book_balance_cents, difference_cents, prepared_by)
      SELECT id, ${staff.id}::uuid, bucket, month, bank_balance_cents, book_balance_cents,
             difference_cents, prepared_by
      FROM reconciliation_drafts WHERE id = ${draftId}::uuid`,
  );
}

export async function getReconcileOverview() {
  const db = getDb();
  const [checked, drafts] = await Promise.all([
    db.reconciliation.findMany({
      orderBy: [{ month: "desc" }, { bucket: "asc" }],
      take: 36,
      select: {
        id: true,
        bucket: true,
        month: true,
        bankBalanceCents: true,
        bookBalanceCents: true,
        differenceCents: true,
        explanation: true,
        checkedAt: true,
        statementId: true,
        preparedBy: { select: { displayName: true } },
        checkedBy: { select: { displayName: true } },
      },
    }),
    db.reconciliationDraft.findMany({
      where: { reconciliation: null },
      orderBy: [{ month: "desc" }, { createdAt: "desc" }],
      take: 100,
      select: {
        id: true,
        bucket: true,
        month: true,
        bankBalanceCents: true,
        bookBalanceCents: true,
        differenceCents: true,
        explanation: true,
        statementId: true,
        createdAt: true,
        preparedById: true,
        preparedBy: { select: { displayName: true } },
      },
    }),
  ]);
  const done = new Set(checked.map((c) => `${c.bucket}:${c.month.toISOString()}`));
  // Only the newest draft per month counts; older ones (and months since checked) are dropped.
  const seen = new Set<string>();
  const waiting = drafts.filter((d) => {
    const key = `${d.bucket}:${d.month.toISOString()}`;
    if (done.has(key) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { checked, waiting };
}
