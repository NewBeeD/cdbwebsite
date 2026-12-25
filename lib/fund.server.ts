import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "./db";
import { summariseMoney, type MoneySummary } from "./ledger";
import { PUBLIC_DATA_TAG } from "./public-data";

// The Constituency Development Fund's own figures, read from the fund books only. Shown on
// the home page beside (never inside) the campaign's totals, and on /fund. Approved
// entries only, cached for about a minute like the rest of the public data.

export type FundMoney = MoneySummary & {
  /** Newest month the Fund's books were checked against its bank statement. */
  reconciledMonth: Date | null;
  hasSample: boolean;
};

export async function getFundMoney(): Promise<FundMoney> {
  "use cache";
  cacheLife("minutes");
  cacheTag(PUBLIC_DATA_TAG);
  const db = getDb();
  const [groups, sample, reconciled] = await Promise.all([
    db.transaction.groupBy({
      by: ["direction", "method"],
      where: { status: "approved", bucket: "fund" },
      _sum: { amountCents: true, feesCents: true },
    }),
    db.transaction.count({ where: { status: "approved", bucket: "fund", isSample: true } }),
    db.reconciliation.findFirst({
      where: { bucket: "fund" },
      orderBy: { month: "desc" },
      select: { month: true },
    }),
  ]);
  return {
    ...summariseMoney(
      groups.map((g) => ({
        direction: g.direction,
        method: g.method,
        amountCents: g._sum.amountCents ?? 0,
        feesCents: g._sum.feesCents ?? 0,
      })),
    ),
    reconciledMonth: reconciled?.month ?? null,
    hasSample: sample > 0,
  };
}
