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
