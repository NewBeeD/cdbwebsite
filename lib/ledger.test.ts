import { describe, expect, it } from "vitest";
import {
  bankEffectCents,
  bookBalanceCents,
  monthEnd,
  summariseMoney,
  type LedgerEntry,
} from "./ledger";

const d = (s: string) => new Date(`${s}T00:00:00Z`);

const base: LedgerEntry = {
  direction: "in",
  bucket: "campaign",
  status: "approved",
  amountCents: 10_000,
  feesCents: 0,
  method: "cash",
  occurredOn: d("2026-10-05"),
};

describe("bankEffectCents", () => {
  it("takes fees off money in and adds them to money out", () => {
    expect(bankEffectCents({ ...base, feesCents: 300 })).toBe(9_700);
    expect(bankEffectCents({ ...base, direction: "out", feesCents: 300 })).toBe(-10_300);
  });

  it("ignores in-kind gifts, which never reach the bank", () => {
    expect(bankEffectCents({ ...base, method: "in_kind" })).toBe(0);
  });

  it("lets a negative correction on money out raise the balance", () => {
    expect(bankEffectCents({ ...base, direction: "out", amountCents: -450 })).toBe(450);
  });
});

describe("bookBalanceCents", () => {
  const entries: LedgerEntry[] = [
    base,
    { ...base, direction: "out", amountCents: 4_000 },
    { ...base, status: "pending", amountCents: 99_999 },
    { ...base, bucket: "fund", amountCents: 50_000 },
    { ...base, occurredOn: d("2026-11-01"), amountCents: 7_000 },
  ];

  it("counts approved entries in one bucket up to the date", () => {
    expect(bookBalanceCents(entries, "campaign", d("2026-10-31"))).toBe(6_000);
    expect(bookBalanceCents(entries, "campaign", d("2026-11-30"))).toBe(13_000);
    expect(bookBalanceCents(entries, "fund", d("2026-11-30"))).toBe(50_000);
  });
});

describe("monthEnd", () => {
  it("finds the last day of the month", () => {
    expect(monthEnd(d("2026-02-01")).toISOString().slice(0, 10)).toBe("2026-02-28");
    expect(monthEnd(d("2026-12-01")).toISOString().slice(0, 10)).toBe("2026-12-31");
  });
});

describe("summariseMoney", () => {
  it("is all zeros with no entries", () => {
    expect(summariseMoney([])).toEqual({
      raisedCents: 0,
      spentCents: 0,
      feesCents: 0,
      balanceCents: 0,
      inKindCents: 0,
      hasEntries: false,
    });
  });

  it("counts fees as spending, so raised - spent = balance = what the bank holds", () => {
    const groups = [
      { direction: "in" as const, method: "cash", amountCents: 150_000, feesCents: 0 },
      { direction: "in" as const, method: "bank_transfer", amountCents: 54_000, feesCents: 1_350 },
      { direction: "out" as const, method: "cheque", amountCents: 32_000, feesCents: 0 },
    ];
    const s = summariseMoney(groups);
    expect(s.raisedCents).toBe(204_000);
    expect(s.feesCents).toBe(1_350);
    expect(s.spentCents).toBe(33_350);
    expect(s.balanceCents).toBe(s.raisedCents - s.spentCents);

    const bank = groups.reduce(
      (sum, g) =>
        sum +
        bankEffectCents({
          ...g,
          bucket: "campaign",
          status: "approved",
          occurredOn: new Date(),
        }),
      0,
    );
    expect(s.balanceCents).toBe(bank);
  });

  it("keeps in-kind gifts out of the totals and reports them beside", () => {
    const s = summariseMoney([
      { direction: "in", method: "cash", amountCents: 10_000, feesCents: 0 },
      { direction: "in", method: "in_kind", amountCents: 35_000, feesCents: 0 },
    ]);
    expect(s.raisedCents).toBe(10_000);
    expect(s.balanceCents).toBe(10_000);
    expect(s.inKindCents).toBe(35_000);
  });

  it("nets out signed corrections", () => {
    const s = summariseMoney([
      { direction: "in", method: "cash", amountCents: 100_000, feesCents: 0 },
      // A 45,000 expense and its -4,500 correction, summed together by the database.
      { direction: "out", method: "cheque", amountCents: 40_500, feesCents: 0 },
    ]);
    expect(s.spentCents).toBe(40_500);
    expect(s.balanceCents).toBe(59_500);
  });
});
