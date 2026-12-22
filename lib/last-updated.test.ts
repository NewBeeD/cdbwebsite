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
      await expect(latest([source])).resolves.toBeNull();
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
});
