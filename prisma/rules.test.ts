/**
 * Proves the money and data rules hold inside the database itself, whatever the app does.
 * Runs every migration against an in-memory Postgres (PGlite), then talks to it in raw SQL,
 * the same way Prisma's RLS-bypassing connection would.
 */
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { bookBalanceCents } from "@/lib/ledger";
import { createMigratedDb } from "@/test/pglite";

const U = {
  admin: "00000000-0000-4000-8000-000000000001",
  treasurer: "00000000-0000-4000-8000-000000000002",
  reviewer: "00000000-0000-4000-8000-000000000003",
  board: "00000000-0000-4000-8000-000000000004",
  editor: "00000000-0000-4000-8000-000000000005",
  formerReviewer: "00000000-0000-4000-8000-000000000006",
} as const;

let db: PGlite;
let projectId: string;

async function one<T>(sql: string, params: unknown[] = []): Promise<T> {
  const res = await db.query<T>(sql, params);
  return res.rows[0];
}

type TxInput = {
  bucket?: "campaign" | "fund" | "restricted";
  direction?: "in" | "out";
  amount?: number;
  createdBy?: string;
  projectId?: string | null;
  correctionOf?: string | null;
  currency?: string;
  originalMinor?: number;
  fxRate?: string;
  method?: string;
  isEstimate?: boolean;
};

async function addTx(t: TxInput = {}): Promise<string> {
  const amount = t.amount ?? 10_000;
  const row = await one<{ id: string }>(
    `INSERT INTO transactions (direction, bucket, occurred_on, amount_cents, original_currency,
       original_amount_minor, fx_rate, method, is_estimate, description, project_id,
       correction_of, created_by)
     VALUES ($1, $2, '2026-11-02', $3, $4, $5, $6, $7, $8, 'SAMPLE entry', $9, $10, $11)
     RETURNING id`,
    [
      t.direction ?? "in",
      t.bucket ?? "campaign",
      amount,
      t.currency ?? "XCD",
      t.originalMinor ?? amount,
      t.fxRate ?? "1",
      t.method ?? "cash",
      t.isEstimate ?? false,
      t.projectId === undefined ? null : t.projectId,
      t.correctionOf ?? null,
      t.createdBy ?? U.treasurer,
    ],
  );
  return row.id;
}

function approve(id: string, by: string) {
  return db.query(
    `UPDATE transactions SET status = 'approved', approved_by = $2, approved_at = now() WHERE id = $1`,
    [id, by],
  );
}

beforeAll(async () => {
  db = await createMigratedDb();
  await db.exec(`
    INSERT INTO users (id, email, display_name, roles, active) VALUES
      ('${U.admin}', 'admin@example.test', 'SAMPLE Admin', '{admin}', true),
      ('${U.treasurer}', 'treasurer@example.test', 'SAMPLE Treasurer', '{treasurer}', true),
      ('${U.reviewer}', 'reviewer@example.test', 'SAMPLE Reviewer', '{reviewer}', true),
      ('${U.board}', 'board@example.test', 'SAMPLE Board member', '{board_member}', true),
      ('${U.editor}', 'editor@example.test', 'SAMPLE Editor', '{editor}', true),
      ('${U.formerReviewer}', 'former@example.test', 'SAMPLE Former reviewer', '{reviewer}', false);
  `);
  projectId = (
    await one<{ id: string }>(
      `INSERT INTO projects (slug, name, villages, summary, status, bucket, updated_at)
       VALUES ('sample-court', 'SAMPLE court', '{bioche}', 'SAMPLE', 'in_progress', 'restricted', now())
       RETURNING id`,
    )
  ).id;
});

afterAll(async () => {
  await db?.close();
});

describe("transactions are append-only", () => {
  it("lets a reviewer approve a pending entry, stamping the time itself", async () => {
    const id = await addTx();
    await db.query(
      `UPDATE transactions SET status = 'approved', approved_by = $2,
         approved_at = '2020-01-01' WHERE id = $1`,
      [id, U.reviewer],
    );
    const row = await one<{ status: string; approved_at: Date }>(
      `SELECT status, approved_at FROM transactions WHERE id = $1`,
      [id],
    );
    expect(row.status).toBe("approved");
    // Back-dating is ignored: the database's clock wins.
    expect(row.approved_at.getFullYear()).toBeGreaterThan(2020);
  });

  it("refuses to update an approved entry", async () => {
    const id = await addTx();
    await approve(id, U.reviewer);
    await expect(
      db.query(`UPDATE transactions SET amount_cents = 1 WHERE id = $1`, [id]),
    ).rejects.toThrow(/cannot be changed/);
    await expect(
      db.query(
        `UPDATE transactions SET status = 'pending', approved_by = NULL,
                 approved_at = NULL WHERE id = $1`,
        [id],
      ),
    ).rejects.toThrow(/cannot be changed/);
  });

  it("refuses to change anything else while approving a pending entry", async () => {
    const id = await addTx();
    await expect(
      db.query(
        `UPDATE transactions SET status = 'approved', approved_by = $2, amount_cents = 99
         WHERE id = $1`,
        [id, U.reviewer],
      ),
    ).rejects.toThrow(/may only set status, approved_by and approved_at/);
    await expect(
      db.query(`UPDATE transactions SET description = 'edited' WHERE id = $1`, [id]),
    ).rejects.toThrow(/cannot be changed/);
  });

  it("refuses to delete or truncate entries, pending or approved", async () => {
    const pending = await addTx();
    const approved = await addTx();
    await approve(approved, U.reviewer);
    await expect(db.query(`DELETE FROM transactions WHERE id = $1`, [pending])).rejects.toThrow(
      /append-only: DELETE/,
    );
    await expect(db.query(`DELETE FROM transactions WHERE id = $1`, [approved])).rejects.toThrow(
      /append-only: DELETE/,
    );
    await expect(db.query(`TRUNCATE transactions CASCADE`)).rejects.toThrow(
      /append-only: TRUNCATE/,
    );
  });

  it("refuses an entry inserted as already approved", async () => {
    await expect(
      db.query(
        `INSERT INTO transactions (direction, bucket, occurred_on, amount_cents,
           original_amount_minor, method, description, created_by, status, approved_by, approved_at)
         VALUES ('in', 'campaign', '2026-11-02', 500, 500, 'cash', 'x', $1, 'approved', $2, now())`,
        [U.treasurer, U.reviewer],
      ),
    ).rejects.toThrow(/must start as pending/);
  });

  it("only lets an admin or treasurer add entries", async () => {
    await expect(addTx({ createdBy: U.editor })).rejects.toThrow(/admin or treasurer/);
  });
});

describe("approvals", () => {
  it("refuses self-approval, including by the admin", async () => {
    const byTreasurer = await addTx({ createdBy: U.treasurer });
    await expect(approve(byTreasurer, U.treasurer)).rejects.toThrow(
      /approve an entry they created/,
    );
    const byAdmin = await addTx({ createdBy: U.admin });
    await expect(approve(byAdmin, U.admin)).rejects.toThrow(/approve an entry they created/);
  });

  it("refuses a Fund approval from someone who is not a board member", async () => {
    const id = await addTx({ bucket: "fund" });
    await expect(approve(id, U.reviewer)).rejects.toThrow(/Fund board member/);
    await expect(approve(id, U.admin)).rejects.toThrow(/Fund board member/);
    await approve(id, U.board);
    const row = await one<{ status: string }>(`SELECT status FROM transactions WHERE id = $1`, [
      id,
    ]);
    expect(row.status).toBe("approved");
  });

  it("refuses approvers without a money role, or who are no longer active", async () => {
    const id = await addTx();
    await expect(approve(id, U.editor)).rejects.toThrow(/can approve money entries/);
    await expect(approve(id, U.formerReviewer)).rejects.toThrow(/can approve money entries/);
  });
});

describe("corrections and money shape", () => {
  it("records a correction as a new linked entry, leaving the original untouched", async () => {
    const original = await addTx({ direction: "out", amount: 50_000 });
    await approve(original, U.reviewer);
    const fix = await addTx({ direction: "out", amount: -5_000, correctionOf: original });
    await approve(fix, U.reviewer);
    const net = await one<{ net: number; n: number }>(
      `SELECT sum(amount_cents)::int AS net, count(*)::int AS n FROM transactions
       WHERE id = $1 OR correction_of = $1`,
      [original],
    );
    expect(net).toEqual({ net: 45_000, n: 2 });
  });

  it("refuses negative amounts except on corrections", async () => {
    await expect(addTx({ amount: -100 })).rejects.toThrow(/tx_amount_positive_unless_correction/);
  });

  it("refuses a correction in another bucket or direction", async () => {
    const original = await addTx({ direction: "out" });
    await expect(addTx({ direction: "in", correctionOf: original })).rejects.toThrow(
      /same bucket and direction/,
    );
    await expect(
      addTx({ direction: "out", bucket: "fund", correctionOf: original }),
    ).rejects.toThrow(/same bucket and direction/);
  });

  it("requires a project on restricted entries", async () => {
    await expect(addTx({ bucket: "restricted", projectId: null })).rejects.toThrow(
      /tx_restricted_names_project/,
    );
    await expect(addTx({ bucket: "restricted", projectId })).resolves.toBeTypeOf("string");
  });

  it("keeps the original currency, amount and rate consistent", async () => {
    // US$100.00 at 2.7 = EC$270.00
    await expect(
      addTx({ currency: "USD", originalMinor: 10_000, fxRate: "2.7", amount: 27_000 }),
    ).resolves.toBeTypeOf("string");
    await expect(
      addTx({ currency: "USD", originalMinor: 10_000, fxRate: "2.7", amount: 30_000 }),
    ).rejects.toThrow(/tx_fx_consistent/);
    await expect(
      addTx({ currency: "XCD", fxRate: "2", amount: 100, originalMinor: 50 }),
    ).rejects.toThrow(/tx_xcd_is_one_to_one/);
  });

  it("marks in-kind gifts as estimates", async () => {
    await expect(addTx({ method: "in_kind", isEstimate: false })).rejects.toThrow(
      /tx_in_kind_is_estimate/,
    );
    await expect(addTx({ method: "in_kind", isEstimate: true })).resolves.toBeTypeOf("string");
  });
});

describe("reconciliations", () => {
  /** Prepare a bank check: the database fills in the book balance and the difference. */
  async function prepare(
    bucket: string,
    month: string,
    bank: number | "book",
    opts: { by?: string; explanation?: string | null } = {},
  ) {
    return one<{ id: string; book_balance_cents: number; difference_cents: number }>(
      `INSERT INTO reconciliation_drafts (bucket, month, bank_balance_cents, book_balance_cents,
         difference_cents, explanation, prepared_by)
       VALUES ($1, $2::date,
               CASE WHEN $3::int IS NULL THEN book_balance_cents($1::bucket, month_end($2::date))
                    ELSE $3::int END,
               999, 999, $4, $5)
       RETURNING id, book_balance_cents, difference_cents`,
      [
        bucket,
        month,
        bank === "book" ? null : bank,
        opts.explanation ?? null,
        opts.by ?? U.treasurer,
      ],
    );
  }

  /** Check a prepared one: only the draft and the checker are really given. */
  function check(draftId: string, by: string, fake: { bank?: number; preparedBy?: string } = {}) {
    return db.query(
      `INSERT INTO reconciliations (draft_id, checked_by, bucket, month, bank_balance_cents,
         book_balance_cents, difference_cents, prepared_by)
       SELECT id, $2, bucket, month, coalesce($3, bank_balance_cents), book_balance_cents,
              difference_cents, coalesce($4, prepared_by)
       FROM reconciliation_drafts WHERE id = $1`,
      [draftId, by, fake.bank ?? null, fake.preparedBy ?? null],
    );
  }

  it("works out the book balance itself, the same way as lib/ledger.ts", async () => {
    const id = await addTx({ amount: 25_000 });
    await approve(id, U.reviewer);
    const entries = await db.query<{
      direction: "in" | "out";
      bucket: "campaign";
      status: "approved";
      amount_cents: number;
      fees_cents: number;
      method: string;
      occurred_on: Date;
    }>(`SELECT * FROM transactions WHERE bucket = 'campaign'`);
    const expected = bookBalanceCents(
      entries.rows.map((e) => ({
        direction: e.direction,
        bucket: e.bucket,
        status: e.status,
        amountCents: e.amount_cents,
        feesCents: e.fees_cents,
        method: e.method,
        occurredOn: new Date(e.occurred_on),
      })),
      "campaign",
      new Date("2026-11-30T00:00:00Z"),
    );
    const draft = await prepare("campaign", "2026-11-01", 0, { explanation: "SAMPLE" });
    expect(draft.book_balance_cents).toBe(expected);
    expect(draft.book_balance_cents).not.toBe(999);
    expect(draft.difference_cents).toBe(-expected);
  });

  it("needs an explanation for any difference", async () => {
    await expect(prepare("campaign", "2026-08-01", 12_345)).rejects.toThrow(
      /rec_draft_difference_explained/,
    );
  });

  it("is prepared only by an admin or treasurer, for a month that is over", async () => {
    await expect(prepare("campaign", "2026-08-01", "book", { by: U.reviewer })).rejects.toThrow(
      /admin or treasurer/,
    );
    await expect(prepare("campaign", "2026-08-15", "book")).rejects.toThrow(/whole month/);
    await expect(prepare("campaign", "2099-01-01", "book")).rejects.toThrow(/not over/);
  });

  it("needs a second person to check it, and copies the prepared figures", async () => {
    const draft = await prepare("campaign", "2026-07-01", "book");
    await expect(check(draft.id, U.treasurer)).rejects.toThrow(/rec_two_people/);
    // Figures typed at the checking step are ignored: they come from the draft.
    await check(draft.id, U.reviewer, { bank: 1, preparedBy: U.reviewer });
    const rec = await one<{ bank_balance_cents: number; prepared_by: string }>(
      `SELECT bank_balance_cents, prepared_by FROM reconciliations WHERE draft_id = $1`,
      [draft.id],
    );
    expect(rec.prepared_by).toBe(U.treasurer);
    expect(rec.bank_balance_cents).toBe(draft.book_balance_cents);
    await expect(prepare("campaign", "2026-07-01", "book")).rejects.toThrow(/already checked/);
  });

  it("is recorded only from a prepared check", async () => {
    await expect(
      db.query(
        `INSERT INTO reconciliations (bucket, month, bank_balance_cents, book_balance_cents,
           difference_cents, prepared_by, checked_by)
         VALUES ('campaign', '2026-06-01', 100, 100, 0, $1, $2)`,
        [U.treasurer, U.reviewer],
      ),
    ).rejects.toThrow(/prepared one/);
  });

  it("refuses an old draft, or one whose books changed since", async () => {
    const old = await prepare("campaign", "2026-05-01", "book");
    const newer = await prepare("campaign", "2026-05-01", 100, { explanation: "SAMPLE" });
    expect(newer.id).not.toBe(old.id);
    await expect(check(old.id, U.reviewer)).rejects.toThrow(/newer bank check/);

    const stale = await prepare("campaign", "2026-04-01", "book");
    const id = await db.query<{ id: string }>(
      `INSERT INTO transactions (direction, bucket, occurred_on, amount_cents,
         original_amount_minor, method, description, created_by)
       VALUES ('in', 'campaign', '2026-04-10', 500, 500, 'cash', 'SAMPLE late', $1) RETURNING id`,
      [U.treasurer],
    );
    await approve(id.rows[0].id, U.reviewer);
    await expect(check(stale.id, U.reviewer)).rejects.toThrow(/changed after/);
  });

  it("can't be changed once recorded", async () => {
    const draft = await prepare("campaign", "2026-03-01", "book");
    await check(draft.id, U.reviewer);
    const { id } = await one<{ id: string }>(`SELECT id FROM reconciliations WHERE draft_id = $1`, [
      draft.id,
    ]);
    await expect(
      db.query(`UPDATE reconciliations SET explanation = 'x' WHERE id = $1`, [id]),
    ).rejects.toThrow(/append-only/);
    await expect(db.query(`DELETE FROM reconciliations WHERE id = $1`, [id])).rejects.toThrow(
      /append-only/,
    );
    await expect(
      db.query(`UPDATE reconciliation_drafts SET bank_balance_cents = 1 WHERE id = $1`, [draft.id]),
    ).rejects.toThrow(/append-only/);
    await expect(
      db.query(`DELETE FROM reconciliation_drafts WHERE id = $1`, [draft.id]),
    ).rejects.toThrow(/append-only/);
  });

  it("needs a board member to check the Fund's books", async () => {
    const draft = await prepare("fund", "2026-10-01", "book");
    await expect(check(draft.id, U.reviewer)).rejects.toThrow(/Fund board member/);
    await expect(check(draft.id, U.board)).resolves.toBeTruthy();
  });
});

describe("receipts", () => {
  async function receipt(entry: string, opts: { from?: string; by?: string } = {}) {
    return (
      await one<{ id: string }>(
        `INSERT INTO documents (kind, title, storage_path, mime_type, transaction_id,
           redacted_from, uploaded_by, updated_at)
         VALUES ('receipt', 'SAMPLE', $1, 'image/jpeg', $2, $3, $4, now()) RETURNING id`,
        [`r/${crypto.randomUUID()}.jpg`, entry, opts.from ?? null, opts.by ?? U.treasurer],
      )
    ).id;
  }

  it("must be redacted before the entry is approved, then the copy goes public with it", async () => {
    const entry = await addTx({ direction: "out" });
    const original = await receipt(entry);
    await expect(approve(entry, U.reviewer)).rejects.toThrow(/Redact every receipt/);

    const copy = await receipt(entry, { from: original });
    await approve(entry, U.reviewer);
    const docs = await db.query<{ id: string; is_public: boolean; approved_by: string | null }>(
      `SELECT id, is_public, approved_by FROM documents WHERE transaction_id = $1`,
      [entry],
    );
    const byId = Object.fromEntries(docs.rows.map((d) => [d.id, d]));
    expect(byId[copy]).toMatchObject({ is_public: true, approved_by: U.reviewer });
    expect(byId[original]).toMatchObject({ is_public: false, approved_by: null });
  });

  it("can't be approved by the person who redacted it", async () => {
    const entry = await addTx({ direction: "out", createdBy: U.admin });
    const original = await receipt(entry, { by: U.admin });
    await receipt(entry, { from: original, by: U.treasurer });
    await expect(approve(entry, U.treasurer)).rejects.toThrow(/You redacted a receipt/);
    await approve(entry, U.reviewer);
  });

  it("has one redacted copy per original, for the same entry, made from the original", async () => {
    const entry = await addTx({ direction: "out" });
    const other = await addTx({ direction: "out" });
    const original = await receipt(entry);
    const copy = await receipt(entry, { from: original });
    await expect(receipt(entry, { from: original })).rejects.toThrow(/documents_one_redaction/);
    await expect(receipt(entry, { from: copy })).rejects.toThrow(/not a redacted copy/);
    const second = await receipt(entry);
    await expect(receipt(other, { from: second })).rejects.toThrow(/same entry/);
  });

  it("is added only by an admin or treasurer and kept once its entry is approved", async () => {
    const entry = await addTx({ direction: "out" });
    await expect(receipt(entry, { by: U.reviewer })).rejects.toThrow(/admin or treasurer/);
    const original = await receipt(entry);
    const copy = await receipt(entry, { from: original });
    await expect(
      db.query(`UPDATE documents SET storage_path = 'r/swapped.jpg' WHERE id = $1`, [copy]),
    ).rejects.toThrow(/kept as uploaded/);
    await approve(entry, U.reviewer);
    for (const id of [copy, original]) {
      await expect(db.query(`DELETE FROM documents WHERE id = $1`, [id])).rejects.toThrow(
        /cannot be deleted/,
      );
    }
  });

  it("added after approval needs its own second-person approval", async () => {
    const entry = await addTx({ direction: "out" });
    await approve(entry, U.reviewer);
    const original = await receipt(entry);
    const copy = await receipt(entry, { from: original });
    const publish = (by: string) =>
      db.query(`UPDATE documents SET is_public = true, approved_by = $2 WHERE id = $1`, [copy, by]);
    await expect(publish(U.treasurer)).rejects.toThrow(/uploaded or redacted/);
    await expect(publish(U.editor)).rejects.toThrow(/can approve receipts/);
    await publish(U.reviewer);
    const doc = await one<{ approved_at: Date | null }>(
      `SELECT approved_at FROM documents WHERE id = $1`,
      [copy],
    );
    expect(doc.approved_at).not.toBeNull();
  });
});

describe("audit log", () => {
  beforeEach(async () => {
    await db.query(`SELECT set_config('app.user_id', '', false)`);
  });

  it("records who changed what, from the app's per-request user", async () => {
    await db.transaction(async (tx) => {
      await tx.query(`SELECT set_config('app.user_id', $1, true)`, [U.admin]);
      await tx.query(`UPDATE site_settings SET emergency_mode = true,
                        emergency_message = 'SAMPLE storm warning' WHERE id = 1`);
    });
    const log = await one<{
      action: string;
      actor_id: string;
      new_data: { emergency_mode: boolean };
    }>(
      `SELECT action, actor_id, new_data FROM audit_log
       WHERE table_name = 'site_settings' ORDER BY id DESC LIMIT 1`,
    );
    expect(log.action).toBe("UPDATE");
    expect(log.actor_id).toBe(U.admin);
    expect(log.new_data.emergency_mode).toBe(true);
  });

  it("records approvals of money entries", async () => {
    const id = await addTx();
    await approve(id, U.reviewer);
    const res = await db.query<{ action: string }>(
      `SELECT action FROM audit_log WHERE table_name = 'transactions' AND row_id = $1 ORDER BY id`,
      [id],
    );
    expect(res.rows.map((r) => r.action)).toEqual(["INSERT", "UPDATE"]);
  });

  it("can't be changed or deleted", async () => {
    await expect(db.query(`UPDATE audit_log SET action = 'x'`)).rejects.toThrow(/append-only/);
    await expect(db.query(`DELETE FROM audit_log`)).rejects.toThrow(/append-only/);
    await expect(db.query(`TRUNCATE audit_log`)).rejects.toThrow(/append-only/);
  });

  it("is attached to every table", async () => {
    const res = await db.query<{ tablename: string }>(
      `SELECT t.tablename FROM pg_tables t
       WHERE t.schemaname = 'public' AND t.tablename NOT IN ('audit_log', '_prisma_migrations')
         AND NOT EXISTS (
           SELECT 1 FROM pg_trigger g JOIN pg_proc p ON p.oid = g.tgfoid
           WHERE g.tgrelid = format('public.%I', t.tablename)::regclass
             AND p.proname = 'write_audit_log')`,
    );
    expect(res.rows).toEqual([]);
  });
});

describe("row-level security and browser access", () => {
  async function asRole<T>(role: "anon" | "authenticated", fn: () => Promise<T>): Promise<T> {
    await db.exec(`SET ROLE ${role}`);
    try {
      return await fn();
    } finally {
      await db.exec(`RESET ROLE`);
    }
  }

  it("is on for every table", async () => {
    const res = await db.query<{ relname: string }>(
      `SELECT relname FROM pg_class
       WHERE relnamespace = 'public'::regnamespace AND relkind = 'r' AND NOT relrowsecurity`,
    );
    expect(res.rows).toEqual([]);
  });

  it("keeps money, donors, consents, documents, users and the audit log away from the browser", async () => {
    for (const role of ["anon", "authenticated"] as const) {
      for (const table of [
        "transactions",
        "donors",
        "consents",
        "documents",
        "users",
        "audit_log",
        "reconciliations",
        "contact_messages",
      ]) {
        await expect(asRole(role, () => db.query(`SELECT * FROM ${table}`))).rejects.toThrow(
          /permission denied/,
        );
      }
      await expect(
        asRole(role, () => db.query(`UPDATE projects SET name = 'hacked'`)),
      ).rejects.toThrow(/permission denied/);
    }
  });

  it("shows public content: projects, and only approved events without private columns", async () => {
    await db.query(
      `INSERT INTO events (slug, title, type, starts_at, place, organiser, approved, approved_by,
         submitted_by_name, updated_at)
       VALUES ('sample-ok', 'SAMPLE ok', 'sport', now(), 'Bioche', 'SAMPLE', true, $1, NULL, now()),
              ('sample-pending', 'SAMPLE pending', 'sport', now(), 'Bioche', 'SAMPLE', false, NULL,
               'Private person', now())`,
      [U.editor],
    );
    const projects = await asRole("anon", () => db.query(`SELECT name FROM projects`));
    expect(projects.rows.length).toBeGreaterThan(0);
    const events = await asRole("anon", () =>
      db.query<{ slug: string }>(`SELECT slug FROM events`),
    );
    expect(events.rows.map((r) => r.slug)).toEqual(["sample-ok"]);
    await expect(
      asRole("anon", () => db.query(`SELECT submitted_by_name FROM events`)),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("privacy rules", () => {
  it("shows a donor's name only while a name consent is active", async () => {
    const { id: donor } = await one<{ id: string }>(
      `INSERT INTO donors (name, location, country, updated_at)
       VALUES ('SAMPLE Donor', 'diaspora', 'US', now()) RETURNING id`,
    );
    const name = async () =>
      (await one<{ n: string }>(`SELECT donor_display_name($1) AS n`, [donor])).n;
    expect(await name()).toBe("Anonymous donor");

    const { id: consent } = await one<{ id: string }>(
      `INSERT INTO consents (purpose, subject_name, given_by, donor_id, given_on, recorded_by)
       VALUES ('name', 'SAMPLE Donor', 'SAMPLE Donor', $1, current_date - 1, $2) RETURNING id`,
      [donor, U.treasurer],
    );
    expect(await name()).toBe("SAMPLE Donor");

    await db.query(`UPDATE consents SET withdrawn_on = current_date WHERE id = $1`, [consent]);
    expect(await name()).toBe("Anonymous donor");
  });

  it("never lets an original receipt or a bank statement be public", async () => {
    const insert = (kind: string, path: string, redactedFrom: string | null) =>
      db.query<{ id: string }>(
        `INSERT INTO documents (kind, title, storage_path, mime_type, is_public, redacted_from,
           uploaded_by, approved_by, approved_at, updated_at)
         VALUES ($1, 'SAMPLE', $2, 'image/jpeg', true, $3, $4, $5, now(), now()) RETURNING id`,
        [kind, path, redactedFrom, U.treasurer, U.reviewer],
      );
    await expect(insert("receipt", "r/original.jpg", null)).rejects.toThrow(
      /documents_receipts_redacted_before_public/,
    );
    await expect(insert("bank_statement", "s/oct.pdf", null)).rejects.toThrow(
      /documents_statements_private/,
    );
    const original = await db.query<{ id: string }>(
      `INSERT INTO documents (kind, title, storage_path, mime_type, uploaded_by, updated_at)
       VALUES ('receipt', 'SAMPLE', 'r/private.jpg', 'image/jpeg', $1, now()) RETURNING id`,
      [U.treasurer],
    );
    await expect(insert("receipt", "r/redacted.jpg", original.rows[0].id)).resolves.toBeTruthy();
  });

  it("needs a reason for every project on hold", async () => {
    await expect(
      db.query(`UPDATE projects SET status = 'on_hold' WHERE id = $1`, [projectId]),
    ).rejects.toThrow(/projects_on_hold_has_reason/);
  });
});

describe("project page details", () => {
  async function consent(purpose: "name" | "photo", withdrawn = false): Promise<string> {
    const row = await one<{ id: string }>(
      `INSERT INTO consents (purpose, subject_name, given_by, given_on, withdrawn_on, recorded_by)
       VALUES ($1, 'SAMPLE Volunteer', 'SAMPLE Volunteer', current_date - 7,
               CASE WHEN $2 THEN current_date ELSE NULL END, $3)
       RETURNING id`,
      [purpose, withdrawn, U.editor],
    );
    return row.id;
  }

  it("counts volunteers but never takes an empty or negative session", async () => {
    const insert = (people: number, hours: string) =>
      db.query(
        `INSERT INTO volunteer_sessions (project_id, worked_on, people_count, hours, activity,
           updated_at)
         VALUES ($1, '2026-11-14', $2, $3, 'SAMPLE floor clean-up', now())`,
        [projectId, people, hours],
      );
    await expect(insert(12, "36")).resolves.toBeTruthy();
    await expect(insert(0, "4")).rejects.toThrow(/volunteer_sessions_people_positive/);
    await expect(insert(3, "0")).rejects.toThrow(/volunteer_sessions_hours_positive/);
  });

  it("thanks a volunteer by name only with an active name consent", async () => {
    const insert = (consentId: string) =>
      db.query(
        `INSERT INTO volunteer_thanks (project_id, consent_id, updated_at) VALUES ($1, $2, now())`,
        [projectId, consentId],
      );
    await expect(insert(await consent("photo"))).rejects.toThrow(/active name consent/);
    await expect(insert(await consent("name", true))).rejects.toThrow(/active name consent/);
    await expect(insert(await consent("name"))).resolves.toBeTruthy();
  });

  it("resolves a problem only with a resolution, and never before it was noted", async () => {
    const insert = (resolvedOn: string | null, resolution: string | null) =>
      db.query(
        `INSERT INTO project_problems (project_id, noted_on, summary, resolved_on, resolution,
           updated_at)
         VALUES ($1, '2026-11-20', 'SAMPLE cement late', $2, $3, now())`,
        [projectId, resolvedOn, resolution],
      );
    await expect(insert(null, null)).resolves.toBeTruthy();
    await expect(insert("2026-11-25", null)).rejects.toThrow(/resolution_together/);
    await expect(insert(null, "SAMPLE arrived")).rejects.toThrow(/resolution_together/);
    await expect(insert("2026-11-01", "SAMPLE arrived")).rejects.toThrow(/resolved_after_noted/);
    await expect(insert("2026-11-25", "SAMPLE arrived")).resolves.toBeTruthy();
  });

  it("publishes a photo of people only with an active photo consent", async () => {
    let n = 0;
    const insert = (showsPeople: boolean, consentId: string | null, isPublic = true) =>
      db.query(
        `INSERT INTO documents (kind, title, storage_path, mime_type, project_id, photo_stage,
           shows_people, photo_consent_id, is_public, uploaded_by, approved_by, approved_at,
           updated_at)
         VALUES ('photo', 'SAMPLE', $1, 'image/jpeg', $2, 'during', $3, $4, $5, $6, $7,
           CASE WHEN $5 THEN now() END, now())`,
        [
          `p/${n++}.jpg`,
          projectId,
          showsPeople,
          consentId,
          isPublic,
          U.editor,
          isPublic ? U.reviewer : null,
        ],
      );
    await expect(insert(false, null)).resolves.toBeTruthy();
    await expect(insert(true, null)).rejects.toThrow(/documents_people_photos_need_consent/);
    await expect(insert(true, await consent("name"))).rejects.toThrow(/photo consent/);
    await expect(insert(true, await consent("photo", true))).rejects.toThrow(/photo consent/);
    await expect(insert(true, await consent("photo"))).resolves.toBeTruthy();
    // A stage is for photos only.
    await expect(
      db.query(
        `INSERT INTO documents (kind, title, storage_path, mime_type, photo_stage, uploaded_by,
           updated_at)
         VALUES ('letter', 'SAMPLE', 'l/1.pdf', 'application/pdf', 'before', $1, now())`,
        [U.editor],
      ),
    ).rejects.toThrow(/documents_stage_only_for_photos/);
  });

  it("keeps thank-yous (names from consents) away from the browser", async () => {
    await db.exec(`SET ROLE anon`);
    try {
      await expect(db.query(`SELECT * FROM volunteer_thanks`)).rejects.toThrow(/permission denied/);
      await expect(db.query(`SELECT * FROM volunteer_sessions`)).resolves.toBeTruthy();
      await expect(db.query(`SELECT * FROM project_partners`)).resolves.toBeTruthy();
      await expect(db.query(`SELECT * FROM project_problems`)).resolves.toBeTruthy();
    } finally {
      await db.exec(`RESET ROLE`);
    }
  });
});

describe("contact messages", () => {
  async function send(fields: { phone?: string | null; email?: string | null; ref?: number }) {
    return one<{ id: string }>(
      `INSERT INTO contact_messages (name, phone, email, message, transaction_number, sender_hash)
       VALUES ('SAMPLE Sender', $1, $2, 'SAMPLE message', $3, 'hash') RETURNING id`,
      [fields.phone ?? null, fields.email ?? null, fields.ref ?? null],
    );
  }

  it("needs a way to reply: a phone/WhatsApp number or an email", async () => {
    await expect(send({})).rejects.toThrow(/contact_messages_reply_way/);
    await expect(send({ phone: "  ", email: "" })).rejects.toThrow(/contact_messages_reply_way/);
    await expect(send({ phone: "767 555 0100" })).resolves.toBeTruthy();
    await expect(send({ email: "sample@example.com" })).resolves.toBeTruthy();
    await expect(send({ phone: "767 555 0100", ref: 0 })).rejects.toThrow(
      /transaction_number_positive/,
    );
  });

  it("keeps a message as sent: only notified_at may be set, once", async () => {
    const { id } = await send({ phone: "767 555 0100", ref: 12 });
    await expect(
      db.query(`UPDATE contact_messages SET message = 'changed' WHERE id = $1`, [id]),
    ).rejects.toThrow(/kept as sent/);
    await db.query(`UPDATE contact_messages SET notified_at = now() WHERE id = $1`, [id]);
    await expect(
      db.query(`UPDATE contact_messages SET notified_at = now() WHERE id = $1`, [id]),
    ).rejects.toThrow(/kept as sent/);
    const audit = await db.query<{ action: string }>(
      `SELECT action FROM audit_log WHERE table_name = 'contact_messages' AND row_id = $1
       ORDER BY id`,
      [id],
    );
    expect(audit.rows.map((r) => r.action)).toEqual(["INSERT", "UPDATE"]);
  });
});
