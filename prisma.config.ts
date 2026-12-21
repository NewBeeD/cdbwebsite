import "dotenv/config";
import { defineConfig } from "prisma/config";

// The Prisma CLI (migrations) uses the DIRECT connection: Supabase's transaction
// pooler can't run migrations. The app itself connects through lib/db.ts.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env["DIRECT_URL"] ?? process.env["DATABASE_URL"],
  },
});
