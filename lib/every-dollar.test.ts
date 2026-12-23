import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createMigratedDb } from "@/test/pglite";
import {
  adminShare,
  approvalLabel,
  centsToDecimal,
  correctionsByEntry,
  csvCell,
  CSV_COLUMNS,
  csvHref,
  everyDollarHref,
  giftOrigins,
  ledgerCsv,
  monthChecks,
  monthlyInOut,
  originalAmountLabel,
  parseMoneyView,
  payeeLabel,
  PUBLIC_LEDGER_SQL,
  PUBLIC_RECONCILIATIONS_SQL,
  spendingByCategory,
  spendingByProject,
  summariseEntries,
  toPublicEntry,
  toPublicReconciliation,
  viewBuckets,
  type LedgerRow,
  type PublicEntry,
  type ReconciliationRow,
} from "./every-dollar";

let nextNumber = 1;
function entry(over: Partial<PublicEntry> = {}): PublicEntry {
  const number = over.number ?? nextNumber++;
  return {
    id: `id-${number}`,
    number,
    direction: "in",
    bucket: "campaign",
    occurredOn: "2026-10-05",
    amountCents: 10_000,
    feesCents: 0,
    originalCurrency: "XCD",
    originalAmountMinor: over.amountCents ?? 10_000,
    fxRate: "1.000000",
    method: "cash",
    isEstimate: false,
    category: null,
    description: "SAMPLE entry",
    project: null,
    donorName: over.direction === "out" ? null : "Anonymous donor",
    donorLocation: null,
    payee: { kind: null, name: null, workersCount: null, workDays: null },
    correctsNumber: null,
    enteredByRoles: ["treasurer"],
    approvedByRoles: ["reviewer"],
    approvedAt: new Date("2026-10-06T15:00:00Z"),
    isSample: true,
    receiptId: null,
    ...over,
  };
}

describe("the view in the URL", () => {
  it("defaults to campaign + project gifts and ignores junk", () => {
    expect(parseMoneyView({})).toEqual({ scope: "campaign-and-gifts" });
    expect(parseMoneyView({ books: "everything" })).toEqual({ scope: "campaign-and-gifts" });
    expect(parseMoneyView({ books: "FUND" })).toEqual({ scope: "fund" });
    expect(parseMoneyView({ project: "../etc" })).toEqual({ scope: "campaign-and-gifts" });
    expect(parseMoneyView({ project: ["sample-court", "x"] })).toEqual({
      scope: "campaign-and-gifts",
      project: "sample-court",
    });
  });

  it("round-trips through links", () => {
    expect(everyDollarHref({ scope: "campaign-and-gifts" })).toBe("/every-dollar");
    expect(everyDollarHref({ scope: "fund" })).toBe("/every-dollar?books=fund");
    expect(everyDollarHref({ scope: "fund", project: "court" })).toBe(
      "/every-dollar?project=court",
    );
    expect(csvHref({ scope: "restricted" })).toBe("/every-dollar/data.csv?books=restricted");
  });

  it("never mixes the Fund into the campaign's books", () => {
    expect(viewBuckets({ scope: "campaign-and-gifts" })).toEqual(["campaign", "restricted"]);
    expect(viewBuckets({ scope: "fund" })).toEqual(["fund"]);
    expect(viewBuckets({ scope: "campaign", project: "court" })).toHaveLength(3);
  });
});

describe("words for an entry", () => {
  it("counts workers and never names people", () => {
    expect(
      payeeLabel({ kind: "workers", name: "Joe Bloggs", workersCount: 3, workDays: "2.0" }),
    ).toBe("Labour: 3 workers, 2 days");
    expect(payeeLabel({ kind: "workers", name: null, workersCount: 1, workDays: "1.0" })).toBe(
      "Labour: 1 worker, 1 day",
    );
    expect(payeeLabel({ kind: "workers", name: null, workersCount: 2, workDays: "0.5" })).toBe(
      "Labour: 2 workers, 0.5 days",
    );
    expect(payeeLabel({ kind: "individual", name: null, workersCount: null, workDays: null })).toBe(
      "A person (name kept private)",
    );
    expect(
      payeeLabel({ kind: "business", name: "SAMPLE Hardware", workersCount: null, workDays: null }),
    ).toBe("SAMPLE Hardware");
  });

  it("gives roles, not names, for the two people on every entry", () => {
    expect(
      approvalLabel({ enteredByRoles: ["admin", "treasurer"], approvedByRoles: ["board_member"] }),
    ).toEqual({ enteredBy: "Treasurer", approvedBy: "Fund Board member" });
  });

  it("shows the original currency and rate of a foreign gift", () => {
    expect(
      originalAmountLabel({
        originalCurrency: "USD",
        originalAmountMinor: 10_000,
        fxRate: "2.700000",
      }),
    ).toBe("US$100.00 at EC$2.7 each");
    expect(
      originalAmountLabel({ originalCurrency: "GBP", originalAmountMinor: 5_050, fxRate: "3.41" }),
    ).toBe("£50.50 at EC$3.41 each");
    expect(
      originalAmountLabel({ originalCurrency: "XCD", originalAmountMinor: 1, fxRate: "1" }),
    ).toBeNull();
  });

  it("links corrections both ways", () => {
    const list = [entry({ number: 5 }), entry({ number: 9, correctsNumber: 5 })];
    expect(correctionsByEntry(list).get(5)).toEqual([9]);
  });
});

describe("sums", () => {
  const court = { slug: "court", name: "SAMPLE Court" };
  const list = [
    entry({
      amountCents: 100_000,
      feesCents: 500,
      donorLocation: "diaspora",
      occurredOn: "2026-08-02",
    }),
    entry({ amountCents: 20_000, donorLocation: "local", occurredOn: "2026-10-01" }),
    entry({ amountCents: 5_000, occurredOn: "2026-10-03" }),
    entry({ amountCents: 35_000, method: "in_kind", isEstimate: true, project: court }),
    entry({ direction: "out", amountCents: 30_000, category: "materials", project: court }),
    entry({ direction: "out", amountCents: 4_500, category: "admin", occurredOn: "2026-10-20" }),
    // A correction knocks 1,000 cents off a materials purchase.
    entry({
      direction: "out",
      amountCents: -1_000,
      category: "materials",
      project: court,
      correctsNumber: 5,
    }),
  ];

  it("raises, spends and balances like the home page", () => {
    const s = summariseEntries(list);
    expect(s.raisedCents).toBe(125_000);
    expect(s.spentCents).toBe(30_000 + 4_500 - 1_000 + 500);
    expect(s.balanceCents).toBe(s.raisedCents - s.spentCents);
    expect(s.inKindCents).toBe(35_000);
  });

  it("fills quiet months with zero and leaves in-kind out", () => {
    expect(monthlyInOut(list)).toEqual([
      { month: "2026-08", inCents: 100_000, outCents: 500 },
      { month: "2026-09", inCents: 0, outCents: 0 },
      { month: "2026-10", inCents: 25_000, outCents: 33_500 },
    ]);
    expect(monthlyInOut([])).toEqual([]);
  });

  it("crosses a year end", () => {
    const m = monthlyInOut([
      entry({ occurredOn: "2026-11-30" }),
      entry({ occurredOn: "2027-01-02" }),
    ]);
    expect(m.map((x) => x.month)).toEqual(["2026-11", "2026-12", "2027-01"]);
  });

  it("breaks spending down by project and by type, fees included", () => {
    expect(spendingByProject(list)).toEqual([
      { key: "court", label: "SAMPLE Court", cents: 29_000 },
      { key: "", label: "General costs (no single project)", cents: 5_000 },
    ]);
    expect(spendingByCategory(list).map((s) => [s.key, s.cents])).toEqual([
      ["materials", 29_000],
      ["admin", 4_500],
      ["fees", 500],
    ]);
  });

  it("works out the admin share (admin spending plus fees)", () => {
    expect(adminShare(list)).toEqual({
      runningCents: 5_000,
      spentCents: 34_000,
      percentLabel: "15%",
    });
    expect(adminShare([entry()]).percentLabel).toBeNull();
    expect(
      adminShare([
        entry({ direction: "out", amountCents: 1_000_000, category: "materials" }),
        entry({ amountCents: 10_000, feesCents: 10 }),
      ]).percentLabel,
    ).toBe("less than 1%");
  });

  it("splits gifts into local, diaspora and not known", () => {
    expect(giftOrigins(list)).toEqual({
      localCents: 20_000,
      diasporaCents: 100_000,
      unknownCents: 5_000,
      inKindCents: 35_000,
    });
  });

  it("marks each month per bucket as checked or not", () => {
    const checks = monthChecks(
      list,
      [
        {
          bucket: "campaign",
          month: "2026-10-01",
          differenceCents: 0,
          explanation: null,
          checkedAt: new Date(),
          isSample: true,
        },
      ],
      ["campaign", "restricted"],
    );
    expect(checks.map((c) => c.month)).toEqual(["2026-10", "2026-09", "2026-08"]);
    expect(checks[0].byBucket.map((b) => Boolean(b.check))).toEqual([true, false]);
  });
});

describe("CSV", () => {
  it("formats cents and defuses formulas", () => {
    expect(centsToDecimal(123_450)).toBe("1234.50");
    expect(centsToDecimal(-5)).toBe("-0.05");
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("-1", "number")).toBe("-1");
    expect(csvCell('Cement, "grey"')).toBe('"Cement, ""grey"""');
    expect(csvCell(null)).toBe("");
  });

  it("has one header and one row per entry, oldest first", () => {
    const csv = ledgerCsv(
      [
        entry({
          number: 2,
          direction: "out",
          payee: { kind: "workers", name: "Hidden Name", workersCount: 3, workDays: "2" },
        }),
        entry({
          number: 1,
          originalCurrency: "USD",
          originalAmountMinor: 3_704,
          amountCents: 10_000,
          fxRate: "2.7",
        }),
      ],
      "https://example.test",
    );
    const lines = csv
      .replace(/^\uFEFF/, "")
      .trim()
      .split("\r\n");
    expect(lines[0]).toBe(CSV_COLUMNS.join(","));
    expect(lines).toHaveLength(3);
    expect(lines[1].startsWith("1,2026-10-05,money in,Campaign")).toBe(true);
    expect(lines[1]).toContain(",USD,37.04,2.7,");
    expect(lines[2]).toContain("Labour: 3 workers, 2 days");
    expect(csv).not.toContain("Hidden Name");
  });
});

describe("the public ledger query, against the real schema", () => {
  let db: PGlite;
  const U = {
    treasurer: "00000000-0000-4000-8000-0000000000e1",
    reviewer: "00000000-0000-4000-8000-0000000000e2",
    board: "00000000-0000-4000-8000-0000000000e3",
  };
  const one = async <T>(sql: string, params: unknown[] = []) =>
    (await db.query<T>(sql, params)).rows[0];

  async function add(over: Record<string, unknown> = {}, approve = true): Promise<string> {
    const t = {
      direction: "in",
      bucket: "campaign",
      amount: 10_000,
      method: "cash",
      category: null,
      donor: null,
      payeeKind: null,
      payeeName: null,
      workers: null,
      correctionOf: null,
      description: "SAMPLE entry",
      ...over,
    };
    const { id } = await one<{ id: string }>(
      `INSERT INTO transactions (direction, bucket, occurred_on, amount_cents, original_amount_minor,
         method, category, description, donor_id, payee_kind, payee_name, workers_count,
         correction_of, created_by)
       VALUES ($1, $2, '2026-10-02', $3, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`,
      [
        t.direction,
        t.bucket,
        t.amount,
        t.method,
        t.category,
        t.description,
        t.donor,
        t.payeeKind,
        t.payeeName,
        t.workers,
        t.correctionOf,
        U.treasurer,
      ],
    );
    if (approve) {
      await db.query(
        `UPDATE transactions SET status = 'approved', approved_by = $2, approved_at = now() WHERE id = $1`,
        [id, t.bucket === "fund" ? U.board : U.reviewer],
      );
    }
    return id;
  }

  const read = async (buckets: string[], project: string | null = null) =>
    (await db.query<LedgerRow>(PUBLIC_LEDGER_SQL, [buckets, project])).rows.map(toPublicEntry);

  let named: string;
  let unnamed: string;
  let original: string;

  beforeAll(async () => {
    db = await createMigratedDb();
    await db.query(
      `INSERT INTO users (id, email, display_name, roles) VALUES
         ($1, 't@x.test', 'SAMPLE Treasurer Person', '{treasurer}'),
         ($2, 'r@x.test', 'SAMPLE Reviewer Person', '{reviewer}'),
         ($3, 'b@x.test', 'SAMPLE Board Person', '{board_member}')`,
      [U.treasurer, U.reviewer, U.board],
    );
    const donor = async (name: string, location: string) =>
      (
        await one<{ id: string }>(
          `INSERT INTO donors (name, location, contact, updated_at)
           VALUES ($1, $2, '+1 767 555 0100', now()) RETURNING id`,
          [name, location],
        )
      ).id;
    const namedDonor = await donor("SAMPLE Named Donor", "diaspora");
    const shyDonor = await donor("SAMPLE Shy Donor", "local");
    await db.query(
      `INSERT INTO consents (purpose, subject_name, given_by, donor_id, given_on, recorded_by)
       VALUES ('name', 'SAMPLE Named Donor', 'SAMPLE Named Donor', $1, current_date - 1, $2)`,
      [namedDonor, U.treasurer],
    );

    named = await add({ donor: namedDonor, description: "SAMPLE named gift" });
    unnamed = await add({ donor: shyDonor, description: "SAMPLE shy gift" });
    await add({ description: "SAMPLE pending gift" }, false);
    await add({ bucket: "fund", description: "SAMPLE fund gift" });
    original = await add({
      direction: "out",
      amount: 30_000,
      category: "labour",
      payeeKind: "workers",
      payeeName: "SAMPLE Worker Name",
      workers: 3,
      description: "SAMPLE labour",
    });
    await add({
      direction: "out",
      amount: -2_000,
      category: "labour",
      correctionOf: original,
      payeeKind: "workers",
      workers: 3,
      description: "SAMPLE correction",
    });
    await add({
      direction: "out",
      amount: 5_000,
      category: "materials",
      payeeKind: "individual",
      payeeName: "SAMPLE Private Person",
      description: "SAMPLE paid a person",
    });
    // The receipt: a private original and an approved, public, redacted copy.
    const { id: privateReceipt } = await one<{ id: string }>(
      `INSERT INTO documents (kind, title, storage_path, mime_type, transaction_id, uploaded_by, updated_at)
       VALUES ('receipt', 'SAMPLE original', 'r/original.jpg', 'image/jpeg', $1, $2, now()) RETURNING id`,
      [original, U.treasurer],
    );
    await db.query(
      `INSERT INTO documents (kind, title, storage_path, mime_type, transaction_id, is_public,
         redacted_from, uploaded_by, approved_by, approved_at, updated_at)
       VALUES ('receipt', 'SAMPLE redacted', 'r/redacted.jpg', 'image/jpeg', $1, true, $2, $3, $4, now(), now())`,
      [original, privateReceipt, U.treasurer, U.reviewer],
    );
<<<<<<< HEAD
    // Prepared by one person (the database works out the book balance), checked by another.
    const { id: draft } = await one<{ id: string }>(
      `INSERT INTO reconciliation_drafts (bucket, month, bank_balance_cents, book_balance_cents,
         difference_cents, explanation, prepared_by)
       VALUES ('campaign', '2026-10-01', book_balance_cents('campaign', '2026-10-31') + 100, 0, 0,
               'SAMPLE bank interest', $1) RETURNING id`,
      [U.treasurer],
    );
    await db.query(
      `INSERT INTO reconciliations (draft_id, checked_by, bucket, month, bank_balance_cents,
         book_balance_cents, difference_cents, prepared_by)
       SELECT id, $2, bucket, month, bank_balance_cents, book_balance_cents, difference_cents,
              prepared_by
       FROM reconciliation_drafts WHERE id = $1`,
      [draft, U.reviewer],
=======
    await db.query(
      `INSERT INTO reconciliations (bucket, month, bank_balance_cents, book_balance_cents,
         difference_cents, explanation, prepared_by, checked_by)
       VALUES ('campaign', '2026-10-01', 100, 0, 100, 'SAMPLE bank interest', $1, $2)`,
      [U.treasurer, U.reviewer],
>>>>>>> 1de65e2762b33b95afa4bc54b3478da1e45d2f90
    );
  });
  afterAll(async () => db?.close());

  it("shows approved entries only: a pending entry never leaves the database", async () => {
    const all = await read(["campaign", "restricted", "fund"]);
    expect(all.map((e) => e.description)).not.toContain("SAMPLE pending gift");
    expect(all).toHaveLength(6);
    const { n } = await one<{ n: number }>(`SELECT count(*)::int AS n FROM transactions`);
    expect(n).toBe(7);
  });

  it("keeps the Fund out of the campaign's books", async () => {
    const campaign = await read(["campaign", "restricted"]);
    expect(campaign.map((e) => e.description)).not.toContain("SAMPLE fund gift");
    expect((await read(["fund"])).map((e) => e.description)).toEqual(["SAMPLE fund gift"]);
  });

  it("names donors only with consent and never shows their contact details", async () => {
    const all = await read(["campaign"]);
    expect(all.find((e) => e.id === named)?.donorName).toBe("SAMPLE Named Donor");
    expect(all.find((e) => e.id === unnamed)?.donorName).toBe("Anonymous donor");
    const text = JSON.stringify(all);
    expect(text).not.toContain("SAMPLE Shy Donor");
    expect(text).not.toContain("555 0100");
  });

  it("never names people paid, nor the staff who entered or approved", async () => {
    const text = JSON.stringify(await read(["campaign"]));
    expect(text).not.toContain("SAMPLE Worker Name");
    expect(text).not.toContain("SAMPLE Private Person");
    expect(text).not.toContain("Person");
    const labour = (await read(["campaign"])).find((e) => e.id === original)!;
    expect(approvalLabel(labour)).toEqual({ enteredBy: "Treasurer", approvedBy: "Reviewer" });
  });

  it("links the redacted receipt only, and numbers the correction", async () => {
    const all = await read(["campaign"]);
    const labour = all.find((e) => e.id === original)!;
    const { id: redacted } = await one<{ id: string }>(
      `SELECT id FROM documents WHERE redacted_from IS NOT NULL`,
    );
    expect(labour.receiptId).toBe(redacted);
    const correction = all.find((e) => e.description === "SAMPLE correction")!;
    expect(correction.correctsNumber).toBe(labour.number);
    expect(correction.amountCents).toBe(-2_000);
  });

  it("filters to one project", async () => {
    expect(await read(["campaign", "restricted", "fund"], "no-such-project")).toEqual([]);
  });

  it("reads reconciliations without the statement", async () => {
    const rows = (
      await db.query<ReconciliationRow>(PUBLIC_RECONCILIATIONS_SQL, [["campaign"]])
    ).rows.map(toPublicReconciliation);
    expect(rows).toEqual([
      expect.objectContaining({
        bucket: "campaign",
        month: "2026-10-01",
        differenceCents: 100,
        explanation: "SAMPLE bank interest",
      }),
    ]);
    expect(Object.keys(rows[0])).not.toContain("statementId");
  });
});
