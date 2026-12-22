/**
 * Proves the money and data rules hold inside the database itself, whatever the app does.
 * Runs every migration against an in-memory Postgres (PGlite), then talks to it in raw SQL,
 * the same way Prisma's RLS-bypassing connection would.
 */
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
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
      `INSERT INTO projects (slug, name, villages, summary, status, updated_at)
       VALUES ('sample-court', 'SAMPLE court', '{bioche}', 'SAMPLE', 'in_progress', now())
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
  it("needs two different people and an explanation for any difference", async () => {
    await expect(
      db.query(
        `INSERT INTO reconciliations (bucket, month, bank_balance_cents, book_balance_cents,
           difference_cents, prepared_by, checked_by)
         VALUES ('campaign', '2026-09-01', 100, 100, 0, $1, $1)`,
        [U.treasurer],
      ),
    ).rejects.toThrow(/rec_two_people/);
    await expect(
      db.query(
        `INSERT INTO reconciliations (bucket, month, bank_balance_cents, book_balance_cents,
           difference_cents, prepared_by, checked_by)
         VALUES ('campaign', '2026-09-01', 100, 90, 10, $1, $2)`,
        [U.treasurer, U.reviewer],
      ),
    ).rejects.toThrow(/rec_difference_explained/);
  });

  it("can't be changed once recorded", async () => {
    const { id } = await one<{ id: string }>(
      `INSERT INTO reconciliations (bucket, month, bank_balance_cents, book_balance_cents,
         difference_cents, prepared_by, checked_by)
       VALUES ('campaign', '2026-10-01', 100, 100, 0, $1, $2) RETURNING id`,
      [U.treasurer, U.reviewer],
    );
    await expect(
      db.query(`UPDATE reconciliations SET explanation = 'x' WHERE id = $1`, [id]),
    ).rejects.toThrow(/append-only/);
    await expect(db.query(`DELETE FROM reconciliations WHERE id = $1`, [id])).rejects.toThrow(
      /append-only/,
    );
  });

  it("needs a board member to check the Fund's books", async () => {
    await expect(
      db.query(
        `INSERT INTO reconciliations (bucket, month, bank_balance_cents, book_balance_cents,
           difference_cents, prepared_by, checked_by)
         VALUES ('fund', '2026-10-01', 0, 0, 0, $1, $2)`,
        [U.treasurer, U.reviewer],
      ),
    ).rejects.toThrow(/Fund board member/);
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
