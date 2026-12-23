import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/lib/generated/prisma/client";

// One Prisma client per server process (and one across hot reloads in dev).
// Note: this connection bypasses Supabase row-level security, so the money rules
// must live in the database (triggers + permissions), not only in this code.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env and fill it in.");
  }
  // DATABASE_POOL_MAX caps the connection pool. The e2e tests set it to 1: their in-memory
  // database multiplexes connections and can mix up two queries sent at once. (So code
  // inside withActor must use its `tx`, never getDb(), or it would wait for itself.)
  const max = Number(process.env.DATABASE_POOL_MAX) || undefined;
  return new PrismaClient({ adapter: new PrismaPg({ connectionString, max }) });
}

export function getDb(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createClient();
  }
  return globalForPrisma.prisma;
}

export type DbTx = Omit<
  PrismaClient,
  "$connect" | "$disconnect" | "$on" | "$transaction" | "$extends"
>;

/**
 * Run writes as a named staff user, in one database transaction. The audit-log triggers read
 * this user from `app.user_id`, so every admin write should go through here.
 * (set_config(..., true) lasts only for this transaction, so it is safe with the pooler.)
 */
export async function withActor<T>(userId: string, fn: (tx: DbTx) => Promise<T>): Promise<T> {
  return getDb().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT set_config('app.user_id', ${userId}, true)`;
    return fn(tx);
  });
}
