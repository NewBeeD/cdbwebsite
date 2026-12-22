// (.mts: an ES module, for top-level await.)
// An in-memory Postgres for the e2e tests: PGlite with every migration applied (the same
// rules as production), the SAMPLE staff logins and SAMPLE public data added, served over
// the Postgres wire protocol so the app connects to it with its normal DATABASE_URL. Gone
// when stopped.

import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { createMigratedDb } from "../../test/pglite";
import { E2E_USERS, TEST_DB_PORT } from "./config";
import { seedPublicSample } from "./sample-public-data";

const db = await createMigratedDb();

for (const user of Object.values(E2E_USERS)) {
  if (!user.staff) continue;
  await db.query(
    `INSERT INTO users (id, email, display_name, roles) VALUES ($1, $2, $3, $4::user_role[])`,
    [user.id, user.email, user.displayName, `{${user.roles.join(",")}}`],
  );
}

await seedPublicSample(db);

const server = new PGLiteSocketServer({
  db,
  host: "127.0.0.1",
  port: TEST_DB_PORT,
  maxConnections: 20,
});
await server.start();
console.log(`Test database listening on 127.0.0.1:${TEST_DB_PORT}`);

const stop = async () => {
  await server.stop();
  await db.close();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
