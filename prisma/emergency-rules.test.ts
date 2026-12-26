/**
 * Emergency mode's rules (migration *_emergency), proved inside the database: who may edit
 * the emergency page, that "Check on someone" requests stay private and as sent, that only
 * an admin or volunteer records an outcome, and that relief money stays in restricted books.
 * Also Get involved (migration *_get_involved): the private volunteer list and ideas box, and
 * reported problems that wait, hidden, and keep who reported them private and as sent.
 */
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createMigratedDb } from "@/test/pglite";

const U = {
  admin: "00000000-0000-4000-8000-0000000000e1",
  editor: "00000000-0000-4000-8000-0000000000e2",
  volunteer: "00000000-0000-4000-8000-0000000000e3",
  treasurer: "00000000-0000-4000-8000-0000000000e4",
  formerVolunteer: "00000000-0000-4000-8000-0000000000e5",
} as const;

let db: PGlite;

/** Run statements as a staff user, the way withActor() does. */
async function as<T>(user: string, fn: (tx: Transaction) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.query(`SELECT set_config('app.user_id', $1, true)`, [user]);
    return fn(tx);
  });
}

const addItem = (tx: Transaction | PGlite, over = "") =>
  tx.query<{ id: string }>(
    `INSERT INTO emergency_items (kind, village, name, status, phone, updated_at)
     VALUES ${over || `('shelter', 'bioche', 'SAMPLE shelter', 'open', NULL, now())`} RETURNING id`,
  );

async function addRequest(): Promise<string> {
  const res = await db.query<{ id: string }>(
    `INSERT INTO check_requests (person_name, village, whereabouts, requester_name,
       requester_contact, sender_hash)
     VALUES ('SAMPLE Auntie', 'bioche', 'By the church', 'SAMPLE Niece', 'niece@example.test', 'h')
     RETURNING id`,
  );
  return res.rows[0].id;
}

const answer = (tx: Transaction, id: string, outcome = "safe", by: string | null = null) =>
  tx.query(
    `UPDATE check_requests SET outcome = $2, checked_by = coalesce($3::uuid, checked_by,
       '00000000-0000-4000-8000-0000000000e3'), checked_at = now() WHERE id = $1`,
    [id, outcome, by],
  );

beforeAll(async () => {
  db = await createMigratedDb();
  await db.exec(`
    INSERT INTO users (id, email, display_name, roles, active) VALUES
      ('${U.admin}', 'a@example.test', 'SAMPLE Admin', '{admin}', true),
      ('${U.editor}', 'e@example.test', 'SAMPLE Editor', '{editor}', true),
      ('${U.volunteer}', 'v@example.test', 'SAMPLE Volunteer', '{volunteer}', true),
      ('${U.treasurer}', 't@example.test', 'SAMPLE Treasurer', '{treasurer}', true),
      ('${U.formerVolunteer}', 'f@example.test', 'SAMPLE Former', '{volunteer}', false);
  `);
});

afterAll(async () => {
  await db?.close();
});

describe("the emergency page's items", () => {
  it("are changed by an admin or editor only", async () => {
    const { rows } = await as(U.editor, (tx) => addItem(tx));
    await as(U.admin, (tx) =>
      tx.query(`UPDATE emergency_items SET status = 'closed' WHERE id = $1`, [rows[0].id]),
    );
    for (const user of [U.volunteer, U.treasurer]) {
      await expect(as(user, (tx) => addItem(tx))).rejects.toThrow(
        /Only an admin or editor can change emergency items/,
      );
      await expect(
        as(user, (tx) => tx.query(`DELETE FROM emergency_items WHERE id = $1`, [rows[0].id])),
      ).rejects.toThrow(/Only an admin or editor/);
    }
  });

  it("give a phone number a number and no status", async () => {
    await expect(
      addItem(db, `('phone_number', NULL, 'SAMPLE police', NULL, NULL, now())`),
    ).rejects.toThrow(/emergency_items_number_shape/);
    await expect(
      addItem(db, `('phone_number', NULL, 'SAMPLE police', 'open', '999', now())`),
    ).rejects.toThrow(/emergency_items_number_shape/);
    await addItem(db, `('phone_number', NULL, 'SAMPLE police', NULL, '999', now())`);
  });
});

describe("check on someone", () => {
  it("arrives with no outcome", async () => {
    await expect(
      db.query(
        `INSERT INTO check_requests (person_name, village, whereabouts, requester_name,
           requester_contact, sender_hash, outcome, checked_by, checked_at)
         VALUES ('x', 'bioche', 'y', 'z', 'z@example.test', 'h', 'safe', $1, now())`,
        [U.volunteer],
      ),
    ).rejects.toThrow(/A new check request has no outcome yet/);
  });

  it("is answered by a volunteer or the admin, who is recorded as the checker", async () => {
    const id = await addRequest();
    await as(U.volunteer, (tx) => answer(tx, id, "not_reached", U.admin));
    const row = await db.query<{ checked_by: string; outcome: string }>(
      `SELECT checked_by, outcome FROM check_requests WHERE id = $1`,
      [id],
    );
    // The actor, whatever the app sent.
    expect(row.rows[0]).toEqual({ checked_by: U.volunteer, outcome: "not_reached" });
    await as(U.admin, (tx) => answer(tx, id, "safe"));
  });

  it("refuses anyone else, and a volunteer whose login is switched off", async () => {
    const id = await addRequest();
    for (const user of [U.editor, U.treasurer, U.formerVolunteer]) {
      await expect(as(user, (tx) => answer(tx, id))).rejects.toThrow(
        /Only an admin or volunteer can answer check requests/,
      );
    }
  });

  it("is kept as sent, and an outcome can't be taken away", async () => {
    const id = await addRequest();
    await expect(
      as(U.admin, (tx) =>
        tx.query(`UPDATE check_requests SET whereabouts = 'elsewhere' WHERE id = $1`, [id]),
      ),
    ).rejects.toThrow(/kept as sent/);
    await as(U.volunteer, (tx) => answer(tx, id));
    await expect(
      as(U.admin, (tx) =>
        tx.query(
          `UPDATE check_requests SET outcome = NULL, checked_by = NULL, checked_at = NULL
           WHERE id = $1`,
          [id],
        ),
      ),
    ).rejects.toThrow(/Choose an outcome/);
  });

  it("is deleted by the admin only", async () => {
    const id = await addRequest();
    await expect(
      as(U.volunteer, (tx) => tx.query(`DELETE FROM check_requests WHERE id = $1`, [id])),
    ).rejects.toThrow(/Only an admin can delete check requests/);
    await as(U.admin, (tx) => tx.query(`DELETE FROM check_requests WHERE id = $1`, [id]));
    const audit = await db.query<{ action: string }>(
      `SELECT action FROM audit_log WHERE table_name = 'check_requests' AND row_id = $1
       ORDER BY id`,
      [id],
    );
    expect(audit.rows.map((r) => r.action)).toEqual(["INSERT", "DELETE"]);
  });

  it("is closed to the browser, like the emergency items table", async () => {
    for (const role of ["anon", "authenticated"]) {
      for (const table of ["check_requests", "emergency_items"]) {
        await db.exec(`SET ROLE ${role}`);
        try {
          await expect(db.query(`SELECT * FROM ${table}`)).rejects.toThrow(/permission denied/);
        } finally {
          await db.exec(`RESET ROLE`);
        }
      }
    }
  });
});

describe("relief money", () => {
  it("keeps the Relief project and its entries in the restricted books", async () => {
    await expect(
      db.query(
        `INSERT INTO projects (slug, name, villages, summary, bucket, updated_at)
         VALUES ('relief', 'SAMPLE relief', '{bioche}', 'SAMPLE', 'campaign', now())`,
      ),
    ).rejects.toThrow(/projects_relief_restricted/);
    const p = await db.query<{ id: string }>(
      `INSERT INTO projects (slug, name, villages, summary, bucket, status, updated_at)
       VALUES ('relief', 'SAMPLE relief', '{bioche}', 'SAMPLE', 'restricted', 'seeking_funds', now())
       RETURNING id`,
    );
    const entry = (bucket: string) =>
      db.query(
        `INSERT INTO transactions (direction, bucket, occurred_on, amount_cents,
           original_amount_minor, method, description, project_id, created_by)
         VALUES ('in', $1, '2026-12-01', 5000, 5000, 'cash', 'SAMPLE relief gift', $2, $3)`,
        [bucket, p.rows[0].id, U.treasurer],
      );
    await expect(entry("campaign")).rejects.toThrow(/Relief money goes in the restricted books/);
    await entry("restricted");
  });
});

describe("volunteer sign-ups", () => {
  const signUp = (over = "") =>
    db.query<{ id: string; consented_at: Date }>(
      `INSERT INTO volunteer_signups (name, phone, skills, consent_text, sender_hash${over ? ", contacted_at, contacted_by" : ""})
       VALUES ('SAMPLE Helper', '767 555 0100', '{building,driving}', 'I agree', 'h'${over})
       RETURNING id, consented_at`,
    );

  it("arrive not yet contacted, and need a way to reach them", async () => {
    await expect(signUp(`, now(), '${U.admin}'`)).rejects.toThrow(/not been contacted yet/);
    await expect(
      db.query(
        `INSERT INTO volunteer_signups (name, consent_text, sender_hash) VALUES ('x', 'I agree', 'h')`,
      ),
    ).rejects.toThrow(/volunteer_signups_reachable/);
  });

  it("are kept as given; only an admin records getting in touch, once", async () => {
    const { rows } = await signUp();
    const id = rows[0].id;
    await expect(
      as(U.admin, (tx) => tx.query(`UPDATE volunteer_signups SET name = 'y' WHERE id = $1`, [id])),
    ).rejects.toThrow(/kept as given/);
    const touch = (user: string) =>
      as(user, (tx) =>
        tx.query(
          `UPDATE volunteer_signups SET contacted_at = now(), contacted_by = $2 WHERE id = $1`,
          [id, U.editor],
        ),
      );
    await expect(touch(U.editor)).rejects.toThrow(/Only an admin can update the volunteer list/);
    await touch(U.admin);
    const row = await db.query<{ contacted_by: string }>(
      `SELECT contacted_by FROM volunteer_signups WHERE id = $1`,
      [id],
    );
    expect(row.rows[0].contacted_by).toBe(U.admin);
    await expect(touch(U.admin)).rejects.toThrow(/recorded once/);
  });

  it("are deleted by the admin only", async () => {
    const { rows } = await signUp();
    await expect(
      as(U.editor, (tx) => tx.query(`DELETE FROM volunteer_signups WHERE id = $1`, [rows[0].id])),
    ).rejects.toThrow(/Only an admin can delete from the volunteer signups list/);
    await as(U.admin, (tx) =>
      tx.query(`DELETE FROM volunteer_signups WHERE id = $1`, [rows[0].id]),
    );
  });
});

describe("the ideas box", () => {
  const addIdea = () =>
    db.query<{ id: string }>(
      `INSERT INTO ideas (idea, village, sender_hash) VALUES ('SAMPLE fix the steps', 'bioche', 'h')
       RETURNING id`,
    );

  it("arrives new, is kept as sent, and only editors record what became of it", async () => {
    await expect(
      db.query(`INSERT INTO ideas (idea, sender_hash, status) VALUES ('x', 'h', 'noted')`),
    ).rejects.toThrow(/A new idea has nothing from staff yet/);
    const { rows } = await addIdea();
    const id = rows[0].id;
    await expect(
      as(U.editor, (tx) => tx.query(`UPDATE ideas SET idea = 'other' WHERE id = $1`, [id])),
    ).rejects.toThrow(/An idea is kept as sent/);
    await expect(
      as(U.treasurer, (tx) => tx.query(`UPDATE ideas SET status = 'noted' WHERE id = $1`, [id])),
    ).rejects.toThrow(/Only an admin or editor can change ideas/);
    await as(U.editor, (tx) =>
      tx.query(`UPDATE ideas SET status = 'noted', staff_note = 'SAMPLE note' WHERE id = $1`, [id]),
    );
  });
});

describe("reported problems", () => {
  const report = (extra = "", values = "") =>
    db.query<{ id: string; number: number }>(
      `INSERT INTO issues (kind, village, place, description, reporter_name, reporter_contact,
         sender_hash${extra})
       VALUES ('road', 'colihaut', 'SAMPLE bend', 'SAMPLE pothole', 'SAMPLE Reporter',
         '767 555 0101', 'h'${values})
       RETURNING id, number`,
    );

  it("wait, hidden, and a public report is never SAMPLE", async () => {
    await expect(report(", published", ", true")).rejects.toThrow(/waits, hidden/);
    await expect(report(", status, status_note", ", 'fixed', 'x'")).rejects.toThrow(
      /waits, hidden/,
    );
    await expect(report(", is_sample", ", true")).rejects.toThrow(/issues_public_not_sample/);
    const { rows } = await report();
    const row = await db.query<{ published: boolean; published_at: Date | null }>(
      `SELECT published, published_at FROM issues WHERE id = $1`,
      [rows[0].id],
    );
    expect(row.rows[0]).toEqual({ published: false, published_at: null });
  });

  it("are published by an admin or editor, who can't change who reported them", async () => {
    const { rows } = await report(", photo_path", ", 'issues/2026/x.jpg'");
    const id = rows[0].id;
    await expect(
      as(U.treasurer, (tx) => tx.query(`UPDATE issues SET published = true WHERE id = $1`, [id])),
    ).rejects.toThrow(/Only an admin or editor can change issues/);
    await expect(
      as(U.editor, (tx) => tx.query(`UPDATE issues SET reporter_name = 'x' WHERE id = $1`, [id])),
    ).rejects.toThrow(/kept as sent/);
    await expect(
      as(U.editor, (tx) =>
        tx.query(`UPDATE issues SET photo_path = 'issues/2026/other.jpg' WHERE id = $1`, [id]),
      ),
    ).rejects.toThrow(/keeps the photo it was sent with/);
    // The photo shows only on a published report.
    await expect(
      as(U.editor, (tx) => tx.query(`UPDATE issues SET photo_public = true WHERE id = $1`, [id])),
    ).rejects.toThrow(/issues_photo_public_checked/);
    await as(U.editor, (tx) =>
      tx.query(`UPDATE issues SET published = true, photo_public = true WHERE id = $1`, [id]),
    );
    const row = await db.query<{ published_at: Date | null }>(
      `SELECT published_at FROM issues WHERE id = $1`,
      [id],
    );
    expect(row.rows[0].published_at).not.toBeNull();
  });

  it("say who it was passed to, or why it was closed", async () => {
    const { rows } = await report();
    const id = rows[0].id;
    for (const status of ["passed_on", "closed"]) {
      await expect(
        as(U.admin, (tx) => tx.query(`UPDATE issues SET status = $2 WHERE id = $1`, [id, status])),
      ).rejects.toThrow(/issues_status_note_needed/);
    }
    await as(U.admin, (tx) =>
      tx.query(
        `UPDATE issues SET status = 'passed_on', status_note = 'SAMPLE Ministry' WHERE id = $1`,
        [id],
      ),
    );
  });

  it("and the volunteer list and ideas are closed to the browser", async () => {
    for (const role of ["anon", "authenticated"]) {
      for (const table of ["volunteer_signups", "ideas", "issues"]) {
        await db.exec(`SET ROLE ${role}`);
        try {
          await expect(db.query(`SELECT * FROM ${table}`)).rejects.toThrow(/permission denied/);
        } finally {
          await db.exec(`RESET ROLE`);
        }
      }
    }
  });
});
