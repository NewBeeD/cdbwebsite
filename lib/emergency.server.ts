import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Staff } from "./auth/staff";
import { rateVerdict, type RateVerdict } from "./contact";
import { getDb, withActor } from "./db";
import { emailConfig, resendSender, type EmailSender } from "./email";
import {
  CHECK_RATE_LIMITS,
  RELIEF_PROJECT_DEFAULTS,
  RELIEF_PROJECT_SLUG,
  type CheckInput,
  type CheckOutcome,
  type EmergencyItem,
  type EmergencyItemInput,
  type EmergencyStatus,
} from "./emergency";
import { PUBLIC_DATA_TAG } from "./public-data";
import { absoluteUrl } from "./site";

// Emergency mode's reads and writes (Prompt 4.4). The page's items are public (through the
// server only); check requests are PRIVATE: read only in /admin/checks, by the admin and
// volunteers. Every admin write runs through withActor, so the audit log names the person
// and the database checks the role again (migration *_emergency).

const ITEM_SELECT = {
  id: true,
  kind: true,
  village: true,
  position: true,
  name: true,
  details: true,
  phone: true,
  status: true,
  isSample: true,
  updatedAt: true,
} as const;

// ---------------------------------------------------------------------------
// The public page (cached for about a minute; admin changes drop the cache)
// ---------------------------------------------------------------------------

/** Every item on the emergency page. Call only after `await connection()`. */
export async function getEmergencyItems(): Promise<EmergencyItem[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(PUBLIC_DATA_TAG);
  return getDb().emergencyItem.findMany({
    select: ITEM_SELECT,
    orderBy: [{ kind: "asc" }, { position: "asc" }, { name: "asc" }],
  });
}

/** The Relief project, if it has been set up. Call only after `await connection()`. */
export async function getReliefProject(): Promise<{ slug: string; name: string } | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(PUBLIC_DATA_TAG);
  return getDb().project.findUnique({
    where: { slug: RELIEF_PROJECT_SLUG },
    select: { slug: true, name: true },
  });
}

// ---------------------------------------------------------------------------
// "Check on someone" (sent from the public page)
// ---------------------------------------------------------------------------

const MINUTE = 60_000;

/** May this sender send one more request now? (The same IP hash as the contact form.) */
export async function checkRequestRate(hash: string, now = new Date()): Promise<RateVerdict> {
  const db = getDb().checkRequest;
  const since = (minutes: number) => new Date(now.getTime() - minutes * MINUTE);
  const [sender10Min, senderDay, everyoneHour] = await Promise.all([
    db.count({ where: { senderHash: hash, createdAt: { gte: since(10) } } }),
    db.count({ where: { senderHash: hash, createdAt: { gte: since(24 * 60) } } }),
    db.count({ where: { createdAt: { gte: since(60) } } }),
  ]);
  return rateVerdict({ sender10Min, senderDay, everyoneHour }, CHECK_RATE_LIMITS);
}

export async function saveCheckRequest(input: CheckInput, hash: string): Promise<string> {
  const row = await getDb().checkRequest.create({
    data: { ...input, senderHash: hash },
    select: { id: true },
  });
  return row.id;
}

/**
 * Tell the admin a request is waiting (best effort, after the response). The email carries
 * no names or places: those stay in the private list.
 */
export async function notifyCheckRequest(id: string, sender?: EmailSender): Promise<void> {
  const config = emailConfig();
  if (!config.enabled) {
    console.info(`Check request ${id} saved; no email sent (${config.reason}).`);
    return;
  }
  try {
    await (sender ?? resendSender(config.apiKey)).send(
      {
        to: config.adminTo,
        subject: "New “Check on someone” request",
        text: [
          "A family has asked for someone to be checked on.",
          "",
          `Open the private list (sign-in needed): ${absoluteUrl("/admin/checks")}`,
        ].join("\n"),
      },
      config.from,
    );
  } catch (error) {
    console.error(`Check request ${id} saved, but the email to the admin failed`, error);
  }
}

// ---------------------------------------------------------------------------
// Admin: the page's items (admin or editor)
// ---------------------------------------------------------------------------

export async function getEmergencyItemsAdmin(): Promise<EmergencyItem[]> {
  return getDb().emergencyItem.findMany({
    select: ITEM_SELECT,
    orderBy: [{ kind: "asc" }, { position: "asc" }, { name: "asc" }],
  });
}

export async function getEmergencyItemAdmin(id: string): Promise<EmergencyItem | null> {
  return getDb().emergencyItem.findUnique({ where: { id }, select: ITEM_SELECT });
}

export async function createEmergencyItem(staff: Staff, input: EmergencyItemInput) {
  return withActor(staff.id, (tx) =>
    tx.emergencyItem.create({ data: { ...input, updatedById: staff.id }, select: { id: true } }),
  );
}

export async function saveEmergencyItem(staff: Staff, id: string, input: EmergencyItemInput) {
  await withActor(staff.id, (tx) =>
    tx.emergencyItem.update({ where: { id }, data: { ...input, updatedById: staff.id } }),
  );
}

/** The quick status change on the list (roads and shelters change by the hour in a storm). */
export async function setEmergencyStatus(staff: Staff, id: string, status: EmergencyStatus | null) {
  await withActor(staff.id, async (tx) => {
    const item = await tx.emergencyItem.findUnique({ where: { id }, select: { kind: true } });
    if (!item || item.kind === "phone_number") return;
    await tx.emergencyItem.update({ where: { id }, data: { status, updatedById: staff.id } });
  });
}

export async function deleteEmergencyItem(staff: Staff, id: string) {
  await withActor(staff.id, (tx) => tx.emergencyItem.delete({ where: { id } }));
}

/** Create the Relief project (restricted books) if it isn't there yet. */
export async function setupReliefProject(staff: Staff): Promise<{ created: boolean }> {
  return withActor(staff.id, async (tx) => {
    const existing = await tx.project.findUnique({
      where: { slug: RELIEF_PROJECT_SLUG },
      select: { id: true },
    });
    if (existing) return { created: false };
    await tx.project.create({
      data: {
        ...RELIEF_PROJECT_DEFAULTS,
        villages: [...RELIEF_PROJECT_DEFAULTS.villages],
      },
    });
    return { created: true };
  });
}

// ---------------------------------------------------------------------------
// Admin: check requests (admin or volunteer; private)
// ---------------------------------------------------------------------------

export type CheckRequestRow = {
  id: string;
  personName: string;
  village: CheckInput["village"];
  whereabouts: string;
  personPhone: string | null;
  requesterName: string;
  requesterContact: string;
  relationship: string | null;
  note: string | null;
  outcome: CheckOutcome | null;
  outcomeNote: string | null;
  checkedAt: Date | null;
  checkedBy: string | null;
  createdAt: Date;
};

const SHOWN = 300;

/** Waiting ones first (oldest first: they have waited longest), then the answered ones. */
export async function getCheckRequests(): Promise<{
  waiting: CheckRequestRow[];
  answered: CheckRequestRow[];
}> {
  const rows = await getDb().checkRequest.findMany({
    orderBy: { createdAt: "desc" },
    take: SHOWN,
    select: {
      id: true,
      personName: true,
      village: true,
      whereabouts: true,
      personPhone: true,
      requesterName: true,
      requesterContact: true,
      relationship: true,
      note: true,
      outcome: true,
      outcomeNote: true,
      checkedAt: true,
      checkedById: true,
      createdAt: true,
    },
  });
  const ids = [...new Set(rows.map((r) => r.checkedById).filter((v): v is string => !!v))];
  const people = ids.length
    ? await getDb().user.findMany({
        where: { id: { in: ids } },
        select: { id: true, displayName: true },
      })
    : [];
  const names = new Map(people.map((p) => [p.id, p.displayName]));
  const all = rows.map(({ checkedById, ...r }) => ({
    ...r,
    checkedBy: checkedById ? (names.get(checkedById) ?? "Staff member") : null,
  }));
  // "Not reached yet" stays in the waiting list: someone still has to get to them.
  const waits = (r: CheckRequestRow) => r.outcome === null || r.outcome === "not_reached";
  return {
    waiting: all.filter(waits).reverse(),
    answered: all.filter((r) => !waits(r)),
  };
}

export async function countWaitingChecks(): Promise<number> {
  return getDb().checkRequest.count({
    where: { OR: [{ outcome: null }, { outcome: "not_reached" }] },
  });
}

export async function recordCheckOutcome(
  staff: Staff,
  id: string,
  input: { outcome: CheckOutcome; outcomeNote: string | null },
) {
  // The database sets checked_by (the actor) and checked_at (its clock).
  await withActor(staff.id, (tx) =>
    tx.checkRequest.update({
      where: { id },
      data: { ...input, checkedById: staff.id, checkedAt: new Date() },
    }),
  );
}

export async function deleteCheckRequest(staff: Staff, id: string) {
  await withActor(staff.id, (tx) => tx.checkRequest.delete({ where: { id } }));
}

/** A database refusal from these tables, in plain words (else null). */
export function emergencyRefusal(error: unknown): string | null {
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
    /Only an admin or volunteer can answer check requests/,
    /Only an admin can delete check requests/,
    /Only an admin or editor can change [^."\n]+/,
    /Relief money goes in the restricted books/,
  ]) {
    const m = pattern.exec(text);
    if (m) return `${m[0].trim()}.`;
  }
  return null;
}
