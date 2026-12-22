import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "./db";
import {
  PUBLIC_LEDGER_SQL,
  PUBLIC_RECONCILIATIONS_SQL,
  toPublicEntry,
  toPublicReconciliation,
  viewBuckets,
  type LedgerRow,
  type MoneyView,
  type PublicEntry,
  type PublicReconciliation,
  type ReconciliationRow,
} from "./every-dollar";
import { PUBLIC_DATA_TAG } from "./public-data";

// The Every Dollar page's reads: approved money and bank checks only (see every-dollar.ts).
// Cached for about a minute and dropped by revalidateTag(PUBLIC_DATA_TAG). Call only after
// `await connection()`.

export type Ledger = {
  entries: PublicEntry[];
  checks: PublicReconciliation[];
  /** The project a ?project= view is about, if it exists. */
  project: { slug: string; name: string; bucket: "campaign" | "fund" | "restricted" } | null;
};

export async function getLedger(view: MoneyView): Promise<Ledger> {
  "use cache";
  cacheLife("minutes");
  cacheTag(PUBLIC_DATA_TAG);
  const db = getDb();
  const buckets = [...viewBuckets(view)];
  const [rows, checks, project] = await Promise.all([
    db.$queryRawUnsafe<LedgerRow[]>(PUBLIC_LEDGER_SQL, buckets, view.project ?? null),
    db.$queryRawUnsafe<ReconciliationRow[]>(PUBLIC_RECONCILIATIONS_SQL, buckets),
    view.project
      ? db.project.findUnique({
          where: { slug: view.project },
          select: { slug: true, name: true, bucket: true },
        })
      : Promise.resolve(null),
  ]);
  return {
    entries: rows.map(toPublicEntry),
    checks: checks.map(toPublicReconciliation),
    project,
  };
}
