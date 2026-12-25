import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createMigratedDb } from "@/test/pglite";
import {
  HOME_SOURCES,
  latestChangeSql,
  newestDate,
  PAGE_DATA_SOURCES,
  type PageDataSource,
} from "./last-updated";
import { VILLAGE_LATEST_CHANGE_SQL } from "./villages";

describe("latestChangeSql", () => {
  it("combines the chosen sources once each", () => {
    const sql = latestChangeSql(["projects", "milestones", "projects"]);
    expect(sql).toBe(
      `SELECT GREATEST((${PAGE_DATA_SOURCES.projects}), (${PAGE_DATA_SOURCES.milestones})) AS latest`,
    );
  });

  it("refuses an empty or unknown source list", () => {
    expect(() => latestChangeSql([])).toThrow();
    expect(() => latestChangeSql(["nope" as PageDataSource])).toThrow(/Unknown/);
  });
});

describe("newestDate", () => {
  it("picks the newest and skips blanks", () => {
    const a = new Date("2026-12-01T00:00:00Z");
    const b = new Date("2026-12-05T00:00:00Z");
    expect(newestDate(a, null, b, undefined)).toBe(b);
    expect(newestDate(null, undefined)).toBeNull();
  });
});

describe("latest change in the database", () => {
  let db: PGlite;
  const author = "00000000-0000-4000-8000-0000000000aa";
  const latest = async (sources: readonly PageDataSource[]) =>
    (await db.query<{ latest: Date | null }>(latestChangeSql(sources))).rows[0].latest;

  beforeAll(async () => {
    db = await createMigratedDb();
    await db.query(
      `INSERT INTO users (id, email, display_name, roles) VALUES ($1, 'e@x.test', 'SAMPLE Editor', '{editor}')`,
      [author],
    );
  });
  afterAll(async () => db.close());

  it("every source query runs against the real schema", async () => {
    for (const source of Object.keys(PAGE_DATA_SOURCES) as PageDataSource[]) {
      // The manifesto's promises come with the migration (*_promises), so they date it.
      if (source === "promises") await expect(latest([source])).resolves.toBeInstanceOf(Date);
      else await expect(latest([source])).resolves.toBeNull();
    }
    await expect(latest(HOME_SOURCES)).resolves.toBeNull();
  });

  it("counts published updates but never drafts", async () => {
    await db.query(
      `INSERT INTO updates (slug, title, body, status, author_id, updated_at)
       VALUES ('draft-1', 'SAMPLE draft', 'x', 'draft', $1, '2026-12-10T12:00:00Z')`,
      [author],
    );
    expect(await latest(["updates"])).toBeNull();

    await db.query(
      `INSERT INTO updates (slug, title, body, status, published_at, author_id, updated_at)
       VALUES ('pub-1', 'SAMPLE post', 'x', 'published', '2026-12-03T12:00:00Z', $1, '2026-12-03T12:00:00Z')`,
      [author],
    );
    expect((await latest(["updates"]))?.toISOString()).toBe("2026-12-03T12:00:00.000Z");
  });

  it("takes the newest across sources", async () => {
    await db.query(
      `INSERT INTO projects (slug, name, summary, updated_at)
       VALUES ('sample-court', 'SAMPLE court', 'x', '2026-12-07T09:00:00Z')`,
    );
    expect((await latest(["updates", "projects", "money"]))?.toISOString()).toBe(
      "2026-12-07T09:00:00.000Z",
    );
  });

  describe("a village page (its own data only)", () => {
    const latest = async (village: string) =>
      (await db.query<{ latest: Date | null }>(VILLAGE_LATEST_CHANGE_SQL, [village])).rows[0]
        .latest;

    const MANIFESTO = "2026-11-25T12:00:00.000Z";

    beforeAll(async () => {
      // The migration's promises (some in every village), dated to the manifesto.
      await db.query(`UPDATE promises SET updated_at = $1`, [MANIFESTO]);
    });

    it("with no other data, is the date of its promises", async () => {
      expect((await latest("bioche"))?.toISOString()).toBe(MANIFESTO);
    });

    it("counts a promise for the whole constituency in every village", async () => {
      await db.query(
        `INSERT INTO promises (slug, title, villages, updated_at)
         VALUES ('sample-everywhere', 'SAMPLE promise', '{}', '2026-12-01T12:00:00Z')`,
      );
      expect((await latest("colihaut"))?.toISOString()).toBe("2026-12-01T12:00:00.000Z");
      expect((await latest("bioche"))?.toISOString()).toBe("2026-12-01T12:00:00.000Z");
      await db.query(`UPDATE promises SET updated_at = $1 WHERE slug = 'sample-everywhere'`, [
        MANIFESTO,
      ]);
    });

    it("counts only that village's projects and posts", async () => {
      await db.query(
        `INSERT INTO projects (slug, name, summary, villages, updated_at)
         VALUES ('sample-village-court', 'SAMPLE court', 'x', '{bioche}', '2026-12-07T09:00:00Z')`,
      );
      expect((await latest("bioche"))?.toISOString()).toBe("2026-12-07T09:00:00.000Z");
      expect((await latest("colihaut"))?.toISOString()).toBe(MANIFESTO);

      // A post about a Bioche project dates Bioche's page, even with no village tag.
      await db.query(
        `INSERT INTO updates (slug, title, body, status, published_at, project_id, author_id, updated_at)
         SELECT 'village-p1', 'SAMPLE post', 'x', 'published', '2026-12-09T12:00:00Z', id, $1, '2026-12-09T12:00:00Z'
         FROM projects WHERE slug = 'sample-village-court'`,
        [author],
      );
      expect((await latest("bioche"))?.toISOString()).toBe("2026-12-09T12:00:00.000Z");

      // A draft never counts.
      await db.query(
        `INSERT INTO updates (slug, title, body, status, villages, author_id, updated_at)
         VALUES ('village-d1', 'SAMPLE draft', 'x', 'draft', '{colihaut}', $1, '2026-12-20T12:00:00Z')`,
        [author],
      );
      expect((await latest("colihaut"))?.toISOString()).toBe(MANIFESTO);
    });
  });
});
