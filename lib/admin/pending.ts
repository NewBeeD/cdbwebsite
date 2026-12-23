import "server-only";
import { getDb } from "@/lib/db";
import { hasAnyRole, MONEY_APPROVER_ROLES, type Role } from "@/lib/auth/roles";
import type { Staff } from "@/lib/auth/staff";

type Bucket = "campaign" | "fund" | "restricted";

/** Buckets whose pending entries this person may approve (the database checks again). */
export function approvableBuckets(roles: readonly Role[]): Bucket[] {
  const buckets: Bucket[] = [];
  if (hasAnyRole(roles, MONEY_APPROVER_ROLES)) buckets.push("campaign", "restricted");
  if (roles.includes("board_member")) buckets.push("fund");
  return buckets;
}

export type PendingEntry = {
  id: string;
  number: number;
  direction: "in" | "out";
  bucket: Bucket;
  occurredOn: Date;
  amountCents: number;
  description: string;
  createdBy: string;
};

export type PendingWork = {
  /** Money entries this person may approve: never their own. */
  entries: PendingEntry[];
  entriesTotal: number;
  /** This person's own entries, waiting for someone else. */
  ownWaiting: number;
  /** Redacted receipts added after their entry was approved, waiting for a second check. */
  receipts: number | null;
  /** Submitted events waiting for an editor. */
  events: number | null;
};

const LIST_LIMIT = 10;

export async function getPendingWork(staff: Staff): Promise<PendingWork> {
  const db = getDb();
  const buckets = approvableBuckets(staff.roles);
  const moneyRole = hasAnyRole(staff.roles, MONEY_APPROVER_ROLES) || buckets.length > 0;
  const contentRole = hasAnyRole(staff.roles, ["admin", "editor"]);
  const createsMoney = hasAnyRole(staff.roles, ["admin", "treasurer"]);

  const forMe = {
    status: "pending" as const,
    bucket: { in: buckets },
    createdById: { not: staff.id },
  };

  const [entries, entriesTotal, ownWaiting, receipts, events] = await Promise.all([
    buckets.length
      ? db.transaction.findMany({
          where: forMe,
          orderBy: [{ occurredOn: "asc" }, { number: "asc" }],
          take: LIST_LIMIT,
          select: {
            id: true,
            number: true,
            direction: true,
            bucket: true,
            occurredOn: true,
            amountCents: true,
            description: true,
            createdBy: { select: { displayName: true } },
          },
        })
      : [],
    buckets.length ? db.transaction.count({ where: forMe }) : 0,
    createsMoney
      ? db.transaction.count({ where: { status: "pending", createdById: staff.id } })
      : 0,
    moneyRole
      ? db.document.count({
          // (Receipts on pending entries are approved with their entry.)
          where: {
            kind: "receipt",
            redactedFromId: { not: null },
            approvedAt: null,
            transaction: { status: "approved" },
          },
        })
      : null,
    contentRole ? db.event.count({ where: { approved: false } }) : null,
  ]);

  return {
    entries: entries.map(({ createdBy, ...entry }) => ({
      ...entry,
      createdBy: createdBy.displayName,
    })),
    entriesTotal,
    ownWaiting,
    receipts,
    events,
  };
}
