/**
 * A project's money stays in that project's own books (migration *_project_books), proved
 * inside the database: an entry for a project must be in the project's books, and a
 * project's books can't change once money is recorded for it.
 */
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createMigratedDb } from "@/test/pglite";

const TREASURER = "00000000-0000-4000-8000-0000000000f1";

let db: PGlite;

async function addProject(slug: string, bucket: string): Promise<string> {
  const res = await db.query<{ id: string }>(
    `INSERT INTO projects (slug, name, villages, summary, bucket, updated_at)
     VALUES ($1, 'SAMPLE project', '{bioche}', 'SAMPLE', $2, now()) RETURNING id`,
    [slug, bucket],
  );
  return res.rows[0].id;
}

const entry = (bucket: string, projectId: string | null) =>
  db.query(
    `INSERT INTO transactions (direction, bucket, occurred_on, amount_cents,
       original_amount_minor, method, description, project_id, created_by)
     VALUES ('in', $1, '2026-12-01', 5000, 5000, 'cash', 'SAMPLE gift', $2, $3)`,
    [bucket, projectId, TREASURER],
  );

beforeAll(async () => {
  db = await createMigratedDb();
  await db.exec(`
    INSERT INTO users (id, email, display_name, roles, active) VALUES
      ('${TREASURER}', 't@example.test', 'SAMPLE Treasurer', '{treasurer}', true);
  `);
});

afterAll(async () => {
  await db.close();
});

describe("a project's books", () => {
  it("takes money only in the project's own books", async () => {
    const fundProject = await addProject("sample-fund-work", "fund");
    await expect(entry("campaign", fundProject)).rejects.toThrow(
      /Money for a project goes in that project's own books \(the Fund\)/,
    );
    await expect(entry("restricted", fundProject)).rejects.toThrow(/own books/);
    await entry("fund", fundProject);

    const campaignProject = await addProject("sample-campaign-work", "campaign");
    await expect(entry("fund", campaignProject)).rejects.toThrow(/own books \(campaign\)/);
    await entry("campaign", campaignProject);

    const giftProject = await addProject("sample-gift-work", "restricted");
    await expect(entry("campaign", giftProject)).rejects.toThrow(/own books \(project gifts\)/);
    await entry("restricted", giftProject);

    // Money for no project at all is unaffected.
    await entry("campaign", null);
  });

  it("can't move to other books once money is recorded for it", async () => {
    const empty = await addProject("sample-not-started", "campaign");
    await db.query(`UPDATE projects SET bucket = 'fund' WHERE id = $1`, [empty]);

    const used = await addProject("sample-has-money", "campaign");
    await entry("campaign", used);
    await expect(
      db.query(`UPDATE projects SET bucket = 'fund' WHERE id = $1`, [used]),
    ).rejects.toThrow(/A project's books can't change once money is recorded for it/);
    // Other changes to the project still go through.
    await db.query(`UPDATE projects SET name = 'SAMPLE renamed' WHERE id = $1`, [used]);
  });
});
