/**
 * The monthly reports' rules (migration *_reports), proved inside the database: who may
 * publish a report, that it is public at once with the database's own time stamp, and that
 * a published report is never changed or deleted.
 */
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createMigratedDb } from "@/test/pglite";

const U = {
  admin: "00000000-0000-4000-8000-0000000000b1",
  treasurer: "00000000-0000-4000-8000-0000000000b2",
  editor: "00000000-0000-4000-8000-0000000000b3",
  reviewer: "00000000-0000-4000-8000-0000000000b4",
  board: "00000000-0000-4000-8000-0000000000b5",
} as const;

let db: PGlite;
let paths = 0;

async function as<T>(user: string, fn: (tx: Transaction) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.query(`SELECT set_config('app.user_id', $1, true)`, [user]);
    return fn(tx);
  });
}

function addReport(
  tx: Transaction,
  by: string,
  o: { books?: string; month?: string; format?: string; projectId?: string | null } = {},
) {
  return tx.query<{ id: string; is_public: boolean; approved_by: string; approved_at: Date }>(
    `INSERT INTO documents (kind, title, storage_path, mime_type, uploaded_by, report_books,
       report_month, report_format, project_id, updated_at)
     VALUES ('report', 'SAMPLE report', $1, 'application/pdf', $2, $3, $4, $5, $6, now())
     RETURNING id, is_public, approved_by, approved_at`,
    [
      `reports/sample-${++paths}.pdf`,
      by,
      o.books ?? "campaign",
      o.month ?? "2026-01-01",
      o.format ?? "full",
      o.projectId ?? null,
    ],
  );
}

beforeAll(async () => {
  db = await createMigratedDb();
  await db.exec(`
    INSERT INTO users (id, email, display_name, roles, active) VALUES
      ('${U.admin}', 'a@example.test', 'SAMPLE Admin', '{admin}', true),
      ('${U.treasurer}', 't@example.test', 'SAMPLE Treasurer', '{treasurer}', true),
      ('${U.editor}', 'e@example.test', 'SAMPLE Editor', '{editor}', true),
      ('${U.reviewer}', 'r@example.test', 'SAMPLE Reviewer', '{reviewer}', true),
      ('${U.board}', 'b@example.test', 'SAMPLE Board', '{board_member}', true);
  `);
});

afterAll(async () => {
  await db?.close();
});

describe("monthly reports", () => {
  it("are published by the treasurer: public at once, stamped by the database", async () => {
    const res = await as(U.treasurer, (tx) => addReport(tx, U.treasurer));
    const row = res.rows[0];
    expect(row.is_public).toBe(true);
    expect(row.approved_by).toBe(U.treasurer);
    expect(row.approved_at).toBeInstanceOf(Date);
  });

  it("are refused from an editor or reviewer, and the Fund's need a board member or treasurer", async () => {
    await expect(as(U.editor, (tx) => addReport(tx, U.editor))).rejects.toThrow(
      /Only an active admin or treasurer can publish monthly reports/,
    );
    await expect(as(U.reviewer, (tx) => addReport(tx, U.reviewer))).rejects.toThrow(
      /Only an active admin or treasurer/,
    );
    await expect(as(U.board, (tx) => addReport(tx, U.board))).rejects.toThrow(
      /Only an active admin or treasurer/,
    );
    await expect(
      as(U.board, (tx) => addReport(tx, U.board, { books: "fund" })),
    ).resolves.toBeDefined();
  });

  it("are saved in the name of the person making them", async () => {
    await expect(as(U.treasurer, (tx) => addReport(tx, U.admin))).rejects.toThrow(
      /A report is saved by the person who made it/,
    );
  });

  it("cover only months that have ended, from their first day", async () => {
    const thisMonth = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Dominica" })
      .format(new Date())
      .slice(0, 7);
    await expect(
      as(U.treasurer, (tx) => addReport(tx, U.treasurer, { month: `${thisMonth}-01` })),
    ).rejects.toThrow(/A monthly report is made once the month has ended/);
    await expect(
      as(U.treasurer, (tx) => addReport(tx, U.treasurer, { month: "2026-01-15" })),
    ).rejects.toThrow(/documents_report_month_first_day/);
  });

  it("name known books and belong to no project or entry", async () => {
    await expect(
      as(U.treasurer, (tx) => addReport(tx, U.treasurer, { books: "everything" })),
    ).rejects.toThrow(/documents_report_books_known/);
    const project = await db.query<{ id: string }>(
      `INSERT INTO projects (slug, name, villages, summary, updated_at)
       VALUES ('sample-report-project', 'SAMPLE', '{colihaut}', 'SAMPLE', now()) RETURNING id`,
    );
    await expect(
      as(U.treasurer, (tx) => addReport(tx, U.treasurer, { projectId: project.rows[0].id })),
    ).rejects.toThrow(/documents_report_fields/);
  });

  it("are kept exactly as published: no change, no hiding, no delete, even by the admin", async () => {
    const { rows } = await as(U.treasurer, (tx) => addReport(tx, U.treasurer));
    const id = rows[0].id;
    for (const sql of [
      `UPDATE documents SET is_public = false WHERE id = $1`,
      `UPDATE documents SET title = 'SAMPLE changed' WHERE id = $1`,
      `DELETE FROM documents WHERE id = $1`,
    ]) {
      await expect(as(U.admin, (tx) => tx.query(sql, [id]))).rejects.toThrow(
        /A published monthly report is kept as made/,
      );
    }
  });

  it("leave other report files to the content editors, as before", async () => {
    const insert = (tx: Transaction, by: string) =>
      tx.query(
        `INSERT INTO documents (kind, title, storage_path, mime_type, uploaded_by, updated_at)
         VALUES ('report', 'SAMPLE uploaded report', $1, 'application/pdf', $2, now())`,
        [`files/sample-${++paths}.pdf`, by],
      );
    await expect(as(U.editor, (tx) => insert(tx, U.editor))).resolves.toBeDefined();
    await expect(as(U.treasurer, (tx) => insert(tx, U.treasurer))).rejects.toThrow(
      /Project leads can only change their own projects/,
    );
  });
});
