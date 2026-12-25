import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Staff } from "./auth/staff";
import { dbDay } from "./dates";
import { getDb, withActor } from "./db";
import type { Village } from "./places";
import type { PastPromiseInput, PromiseInput, PromiseSnapshot, PromiseStatus } from "./promises";
import { PUBLIC_DATA_TAG } from "./public-data";

// The promise tracker's reads and writes (Prompt 7.2). Promises and their history are
// public (through the server only; staff names never leave it). Every admin write runs
// through withActor, so the audit log names the person, the database checks the role
// again, and its trigger writes the promise's history (migration *_promises).

export type PublicPromise = {
  slug: string;
  title: string;
  detail: string | null;
  planSlug: string | null;
  villages: Village[];
  syndicate: boolean;
  status: PromiseStatus;
  reason: string | null;
  position: number;
  isSample: boolean;
  project: { slug: string; name: string } | null;
  /** Oldest first: the promise as it stood after each change. */
  history: PromiseSnapshot[];
};

const PUBLIC_SELECT = {
  slug: true,
  title: true,
  detail: true,
  planSlug: true,
  villages: true,
  syndicate: true,
  status: true,
  reason: true,
  position: true,
  isSample: true,
  project: { select: { slug: true, name: true } },
  changes: {
    orderBy: { changedAt: "asc" },
    select: { changedAt: true, status: true, reason: true, title: true, detail: true },
  },
} as const;

/**
 * Every promise, in the manifesto's order, with its history. One cached list serves the
 * tracker, the village pages and the plan pages. Call only after `await connection()`.
 */
export async function getPublicPromises(): Promise<PublicPromise[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(PUBLIC_DATA_TAG);
  const rows = await getDb().manifestoPromise.findMany({
    select: PUBLIC_SELECT,
    orderBy: [{ position: "asc" }, { title: "asc" }],
  });
  return rows.map(({ changes, ...p }) => ({ ...p, history: changes }));
}

export type PublicPastPromise = {
  id: string;
  title: string;
  saidBy: string;
  /** "YYYY-MM-DD" */
  saidOn: string;
  villages: Village[];
  sourceUrl: string | null;
  /** Served through /files/<id>, which checks again that it is public. */
  sourceDocumentId: string | null;
  sourceLabel: string;
  note: string | null;
  isSample: boolean;
};

/**
 * The record of past government promises, oldest first. An entry shows only while its
 * source can be opened: a web link, or a document that is still public.
 */
export async function getPastPromises(): Promise<PublicPastPromise[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(PUBLIC_DATA_TAG);
  const rows = await getDb().pastPromise.findMany({
    where: { OR: [{ sourceUrl: { not: null } }, { sourceDocument: { isPublic: true } }] },
    orderBy: [{ saidOn: "asc" }, { title: "asc" }],
    select: {
      id: true,
      title: true,
      saidBy: true,
      saidOn: true,
      villages: true,
      sourceUrl: true,
      sourceLabel: true,
      note: true,
      isSample: true,
      sourceDocument: { select: { id: true, isPublic: true } },
    },
  });
  return rows.map(({ sourceDocument, saidOn, ...r }) => ({
    ...r,
    saidOn: dbDay(saidOn),
    sourceDocumentId: sourceDocument?.isPublic ? sourceDocument.id : null,
  }));
}

// ---------------------------------------------------------------------------
// Admin (admin and editors; the database checks the same)
// ---------------------------------------------------------------------------

export async function listPromisesAdmin() {
  return getDb().manifestoPromise.findMany({
    orderBy: [{ position: "asc" }, { title: "asc" }],
    select: {
      id: true,
      slug: true,
      title: true,
      villages: true,
      syndicate: true,
      status: true,
      reason: true,
      position: true,
      isSample: true,
      updatedAt: true,
      project: { select: { name: true } },
    },
  });
}

export async function getPromiseAdmin(id: string) {
  return getDb().manifestoPromise.findUnique({
    where: { id },
    select: {
      id: true,
      slug: true,
      title: true,
      detail: true,
      planSlug: true,
      villages: true,
      syndicate: true,
      projectId: true,
      status: true,
      reason: true,
      position: true,
      isSample: true,
      updatedAt: true,
      changes: {
        orderBy: { changedAt: "asc" },
        select: {
          changedAt: true,
          status: true,
          reason: true,
          title: true,
          detail: true,
          changedById: true,
        },
      },
    },
  });
}

/** Projects a promise can link to, by name. */
export async function promiseProjectOptions(): Promise<{ id: string; name: string }[]> {
  return getDb().project.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });
}

/** Staff names for the admin's own history view (never shown in public). */
export async function staffNames(ids: readonly string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return new Map();
  const users = await getDb().user.findMany({
    where: { id: { in: unique } },
    select: { id: true, displayName: true },
  });
  return new Map(users.map((u) => [u.id, u.displayName]));
}

export async function createPromise(staff: Staff, input: PromiseInput) {
  return withActor(staff.id, (tx) =>
    tx.manifestoPromise.create({
      data: { ...input, updatedById: staff.id },
      select: { id: true },
    }),
  );
}

/** Saves the promise; the slug never changes, so links to it keep working. */
export async function savePromise(staff: Staff, id: string, input: PromiseInput) {
  const { slug: _slug, ...data } = input;
  void _slug;
  await withActor(staff.id, (tx) =>
    tx.manifestoPromise.update({ where: { id }, data: { ...data, updatedById: staff.id } }),
  );
}

/** Public documents a past promise can cite (never receipts, statements or photos). */
export async function sourceDocumentOptions(): Promise<{ id: string; title: string }[]> {
  return getDb().document.findMany({
    where: { isPublic: true, kind: { in: ["letter", "report", "constitution", "other"] } },
    orderBy: { createdAt: "desc" },
    select: { id: true, title: true },
  });
}

export async function listPastPromisesAdmin() {
  return getDb().pastPromise.findMany({
    orderBy: [{ saidOn: "asc" }, { title: "asc" }],
    select: {
      id: true,
      title: true,
      saidBy: true,
      saidOn: true,
      sourceLabel: true,
      isSample: true,
      updatedAt: true,
    },
  });
}

export async function getPastPromiseAdmin(id: string) {
  const row = await getDb().pastPromise.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      saidBy: true,
      saidOn: true,
      villages: true,
      sourceUrl: true,
      sourceDocumentId: true,
      sourceLabel: true,
      note: true,
      isSample: true,
      updatedAt: true,
    },
  });
  return row ? { ...row, saidOn: dbDay(row.saidOn) } : null;
}

const pastData = (input: PastPromiseInput, staffId: string) => ({
  ...input,
  saidOn: new Date(`${input.saidOn}T00:00:00Z`),
  updatedById: staffId,
});

export async function createPastPromise(staff: Staff, input: PastPromiseInput) {
  return withActor(staff.id, (tx) =>
    tx.pastPromise.create({ data: pastData(input, staff.id), select: { id: true } }),
  );
}

export async function savePastPromise(staff: Staff, id: string, input: PastPromiseInput) {
  await withActor(staff.id, (tx) =>
    tx.pastPromise.update({ where: { id }, data: pastData(input, staff.id) }),
  );
}

export async function deletePastPromise(staff: Staff, id: string) {
  await withActor(staff.id, (tx) => tx.pastPromise.delete({ where: { id } }));
}

/** The database's own refusals, in words staff can act on; null for anything else. */
export function promiseRefusal(error: unknown): string | null {
  const parts: string[] = [];
  let e: unknown = error;
  for (let i = 0; e && i < 5; i++) {
    if (e instanceof Error) parts.push(e.message);
    const meta = (e as { meta?: unknown }).meta;
    if (meta) parts.push(JSON.stringify(meta));
    e = (e as { cause?: unknown }).cause;
  }
  const text = parts.join(" ");
  for (const pattern of [
    /Only an admin or editor can change [^."\n]+/,
    /A promise is never deleted[^."\n]*/,
    /A past promise's (?:date|source) [^."\n]+/,
  ]) {
    const m = pattern.exec(text);
    if (m) return `${m[0].trim()}.`;
  }
  if (/promises_changed_needs_reason/.test(text)) {
    return "Say why the promise changed. The reason is shown in public, always.";
  }
  if (/past_promises_need_source/.test(text)) return "Add a source. No source, no entry.";
  if ((error as { code?: string }).code === "P2002" || /Unique constraint/.test(text)) {
    return "That web address is already used by another promise. Change the short name (slug).";
  }
  return null;
}
