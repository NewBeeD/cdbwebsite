import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";

const MIGRATIONS_DIR = join(import.meta.dirname, "..", "prisma", "migrations");

/**
 * A throwaway in-memory Postgres (PGlite, real Postgres compiled to WASM) with every
 * migration in prisma/migrations applied in order, exactly as `prisma migrate deploy` would.
 * Lets the database rules be tested without Docker or a Supabase project.
 */
export async function createMigratedDb(): Promise<PGlite> {
  const db = await PGlite.create();
  const folders = readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  for (const folder of folders) {
    const sql = readFileSync(join(MIGRATIONS_DIR, folder, "migration.sql"), "utf8");
    try {
      await db.exec(sql);
    } catch (error) {
      throw new Error(`Migration ${folder} failed: ${(error as Error).message}`);
    }
  }
  return db;
}
