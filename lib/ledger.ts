/**
 * Pure ledger arithmetic over money entries (amounts in integer EC$ cents).
 * Corrections are ordinary entries with a signed amount, so plain sums stay right.
 */

export type LedgerEntry = {
  direction: "in" | "out";
  bucket: "campaign" | "fund" | "restricted";
  status: "pending" | "approved";
  amountCents: number;
  feesCents: number;
  /** In-kind gifts never touch the bank account. */
  method: string;
  occurredOn: Date;
};

/** What this entry did to the bank balance, in cents (fees always reduce it). */
export function bankEffectCents(e: LedgerEntry): number {
  if (e.method === "in_kind") return 0;
  return e.direction === "in" ? e.amountCents - e.feesCents : -(e.amountCents + e.feesCents);
}

/**
 * The book balance of one bucket at the end of `onOrBefore` (inclusive), from approved
 * entries only. This is the figure a monthly reconciliation checks against the bank.
 */
export function bookBalanceCents(
  entries: readonly LedgerEntry[],
  bucket: LedgerEntry["bucket"],
  onOrBefore: Date,
): number {
  return entries
    .filter((e) => e.status === "approved" && e.bucket === bucket && e.occurredOn <= onOrBefore)
    .reduce((sum, e) => sum + bankEffectCents(e), 0);
}

/** Last day of the month containing `firstOfMonth`, as a UTC date. */
export function monthEnd(firstOfMonth: Date): Date {
  return new Date(Date.UTC(firstOfMonth.getUTCFullYear(), firstOfMonth.getUTCMonth() + 1, 0));
}

/** Approved money summed per direction and kind, as the database groups it. */
export type MoneyGroup = {
  direction: "in" | "out";
  method: string;
  amountCents: number;
  feesCents: number;
};

export type MoneySummary = {
  /** Money received (not in-kind gifts), before fees. */
  raisedCents: number;
  /** Money paid out plus every bank or payment fee. */
  spentCents: number;
  /** Of `spentCents`, how much was fees. */
  feesCents: number;
  /** raised - spent: what should be in the bank. */
  balanceCents: number;
  /** Gifts of goods or time at their estimated value. Never part of the balance. */
  inKindCents: number;
  /** Any approved entries at all (zero totals can still mean "nothing yet"). */
  hasEntries: boolean;
};

/**
 * Raised, Spent and Balance from approved entries, so that Raised - Spent = Balance exactly
 * and Balance matches the bank (bankEffectCents): fees count as spending, and in-kind gifts
 * are reported beside the totals, never inside them. Corrections are signed, so they net out.
 */
export function summariseMoney(groups: readonly MoneyGroup[]): MoneySummary {
  let raised = 0;
  let paidOut = 0;
  let fees = 0;
  let inKind = 0;
  for (const g of groups) {
    if (g.method === "in_kind") {
      if (g.direction === "in") inKind += g.amountCents;
      continue;
    }
    fees += g.feesCents;
    if (g.direction === "in") raised += g.amountCents;
    else paidOut += g.amountCents;
  }
  const spent = paidOut + fees;
  return {
    raisedCents: raised,
    spentCents: spent,
    feesCents: fees,
    balanceCents: raised - spent,
    inKindCents: inKind,
    hasEntries: groups.length > 0,
  };
}
