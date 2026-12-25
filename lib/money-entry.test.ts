import { describe, expect, it } from "vitest";
import {
  centsToInput,
  convertToEcCents,
  parseAmount,
  parseCorrection,
  parseDay,
  parseEntry,
  parseRate,
  parseReconcileMonth,
  recentEndedMonths,
  type EntryFields,
} from "./money-entry";

const PROJECT = { id: "11111111-1111-4111-8111-111111111111", slug: "sample-court" };
const DONOR = "22222222-2222-4222-8222-222222222222";
const ctx = { today: "2026-12-22", projects: [PROJECT], donorIds: new Set([DONOR]) };

const gift: EntryFields = {
  direction: "in",
  bucket: "campaign",
  occurredOn: "2026-12-01",
  method: "cash",
  amount: "250",
  description: "SAMPLE gift at the meeting",
};

const spend: EntryFields = {
  direction: "out",
  bucket: "campaign",
  occurredOn: "2026-12-02",
  method: "cash",
  amount: "320.00",
  category: "events",
  payeeKind: "business",
  payeeName: "SAMPLE Sound Co.",
  description: "SAMPLE sound hire",
};

function errorsOf(f: EntryFields) {
  const r = parseEntry(f, ctx);
  return r.ok ? {} : r.errors;
}

describe("amounts and rates", () => {
  it("reads dollars as typed, into whole cents", () => {
    expect(parseAmount("250")).toBe(25_000);
    expect(parseAmount("1,250.5")).toBe(125_050);
    expect(parseAmount("EC$ 13.50")).toBe(1_350);
    expect(parseAmount("0.07")).toBe(7);
    expect(parseAmount("12.345")).toBeNull();
    expect(parseAmount("abc")).toBeNull();
    expect(parseAmount("-5")).toBeNull();
    expect(parseAmount("-5", { allowNegative: true })).toBe(-500);
    expect(parseAmount("")).toBeNull();
  });

  it("reads rates exactly and converts without floating-point drift", () => {
    expect(parseRate("2.70")).toBe("2.70");
    expect(parseRate("0")).toBeNull();
    expect(parseRate("1.1234567")).toBeNull();
    expect(convertToEcCents(10_000, "2.7")).toBe(27_000);
    expect(convertToEcCents(33_333, "3.456789")).toBe(115_225); // 115225.15...
    expect(convertToEcCents(1, "0.5")).toBe(1); // half rounds away from zero
    expect(centsToInput(125_050)).toBe("1250.50");
    expect(centsToInput(-500)).toBe("-5.00");
  });

  it("accepts real calendar days only", () => {
    expect(parseDay("2026-02-28")).toBe("2026-02-28");
    expect(parseDay("2026-02-30")).toBeNull();
    expect(parseDay("20/11/2026")).toBeNull();
  });
});

describe("parseEntry", () => {
  it("takes a simple cash gift, anonymous unless a donor is chosen", () => {
    const r = parseEntry(gift, ctx);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value).toMatchObject({
      amountCents: 25_000,
      originalAmountMinor: 25_000,
      currency: "XCD",
      fxRate: "1",
      feesCents: 0,
      category: null,
      payee: null,
      donor: { kind: "none" },
      nameConsentOn: null,
    });
  });

  it("converts a diaspora gift in US$ and keeps the original amount", () => {
    const r = parseEntry(
      { ...gift, currency: "USD", amount: "100", fxRate: "2.70", fees: "5.40" },
      ctx,
    );
    expect(r.ok && r.value).toMatchObject({
      currency: "USD",
      originalAmountMinor: 10_000,
      fxRate: "2.70",
      amountCents: 27_000,
      feesCents: 540,
    });
    expect(errorsOf({ ...gift, currency: "GBP", amount: "100" }).fxRate).toMatch(/EC\$ one GBP/);
  });

  it("needs a project for restricted money", () => {
    expect(errorsOf({ ...gift, bucket: "restricted" }).project).toMatch(/one project/);
    const bySlug = parseEntry({ ...gift, bucket: "restricted", project: "sample-court" }, ctx);
    expect(bySlug.ok && bySlug.value.projectId).toBe(PROJECT.id);
    expect(errorsOf({ ...gift, project: "nope" }).project).toBeDefined();
  });

  it("keeps an entry in its project's own books", () => {
    const fundProject = {
      id: "33333333-3333-4333-8333-333333333333",
      slug: "fund-work",
      bucket: "fund" as const,
    };
    const withBooks = { ...ctx, projects: [fundProject] };
    const wrong = parseEntry({ ...gift, project: "fund-work" }, withBooks);
    expect(!wrong.ok && wrong.errors.bucket).toMatch(/Constituency Development Fund books/);
    const right = parseEntry({ ...gift, bucket: "fund", project: "fund-work" }, withBooks);
    expect(right.ok && right.value.projectId).toBe(fundProject.id);
  });

  it("refuses future dates, zero amounts and blank descriptions", () => {
    const e = errorsOf({ ...gift, occurredOn: "2026-12-23", amount: "0", description: "  " });
    expect(Object.keys(e).sort()).toEqual(["amount", "description", "occurredOn"]);
  });

  it("marks in-kind gifts as estimates, with no fees, and never as money out", () => {
    const r = parseEntry({ ...gift, method: "in_kind" }, ctx);
    expect(r.ok && r.value.isEstimate).toBe(true);
    expect(errorsOf({ ...gift, method: "in_kind", fees: "1" }).fees).toBeDefined();
    expect(errorsOf({ ...spend, method: "in_kind" }).method).toMatch(/gifts received/);
  });

  it("needs a category and a payee for money out", () => {
    const e = errorsOf({ ...spend, category: "", payeeKind: "" });
    expect(e.category).toBeDefined();
    expect(e.payeeKind).toBeDefined();
    expect(errorsOf({ ...spend, payeeName: "" }).payeeName).toMatch(/business or group/);
  });

  it("counts workers instead of naming them", () => {
    const r = parseEntry(
      {
        ...spend,
        category: "labour",
        payeeKind: "workers",
        payeeName: "A Person",
        workers: "3",
        days: "2",
      },
      ctx,
    );
    expect(r.ok && r.value.payee).toEqual({ kind: "workers", count: 3, days: "2", name: null });
    expect(errorsOf({ ...spend, payeeKind: "workers", workers: "0" }).workers).toBeDefined();
  });

  it("drops donor details from money out, and payee details from money in", () => {
    const out = parseEntry({ ...spend, donorChoice: DONOR }, ctx);
    expect(out.ok && out.value.donor).toEqual({ kind: "none" });
    const inn = parseEntry(
      { ...gift, payeeKind: "business", payeeName: "X", category: "labour" },
      ctx,
    );
    expect(inn.ok && [inn.value.payee, inn.value.category]).toEqual([null, null]);
  });

  it("adds a new donor, and records name permission only with a date", () => {
    const r = parseEntry(
      {
        ...gift,
        donorChoice: "new",
        donorName: "SAMPLE Donor",
        donorLocation: "diaspora",
        donorCountry: "us",
        showName: "on",
        consentOn: "2026-12-01",
      },
      ctx,
    );
    expect(r.ok && r.value).toMatchObject({
      donor: { kind: "new", name: "SAMPLE Donor", location: "diaspora", country: "US" },
      nameConsentOn: "2026-12-01",
    });
    expect(errorsOf({ ...gift, donorChoice: DONOR, showName: "on" }).consentOn).toBeDefined();
    expect(errorsOf({ ...gift, showName: "on", consentOn: "2026-12-01" }).showName).toBeDefined();
    expect(
      errorsOf({ ...gift, donorChoice: "33333333-3333-4333-8333-333333333333" }).donorChoice,
    ).toBeDefined();
  });
});

describe("parseCorrection", () => {
  it("works out the adjustment from what the books show now", () => {
    const r = parseCorrection(
      { correctAmount: "275", reason: "SAMPLE: receipt says 275" },
      { today: "2026-12-22", currentCents: 32_000 },
    );
    expect(r.ok && r.value).toEqual({
      adjustmentCents: -4_500,
      occurredOn: "2026-12-22",
      description: "SAMPLE: receipt says 275",
    });
    const reversal = parseCorrection(
      { correctAmount: "0", reason: "SAMPLE: entered twice" },
      { today: "2026-12-22", currentCents: 32_000 },
    );
    expect(reversal.ok && reversal.value.adjustmentCents).toBe(-32_000);
  });

  it("refuses no change and a missing reason", () => {
    const r = parseCorrection(
      { correctAmount: "320" },
      { today: "2026-12-22", currentCents: 32_000 },
    );
    expect(r.ok ? {} : Object.keys(r.errors).sort()).toEqual(["correctAmount", "reason"]);
  });
});

describe("bank check months", () => {
  it("accepts only months that have ended", () => {
    expect(parseReconcileMonth("2026-11", "2026-12-22")).toBe("2026-11-01");
    expect(parseReconcileMonth("2026-12", "2026-12-22")).toBeNull();
    expect(parseReconcileMonth("2026-13", "2026-12-22")).toBeNull();
    expect(recentEndedMonths("2026-01-15", 3)).toEqual(["2025-12", "2025-11", "2025-10"]);
  });
});
