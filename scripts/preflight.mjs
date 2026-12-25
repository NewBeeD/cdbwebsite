// Launch pre-flight (docs/LAUNCH-CHECKLIST.md): READ-ONLY checks of a database before the
// site is announced. Changes nothing.
//
//   DOTENV_CONFIG_PATH=.env.production node scripts/preflight.mjs
//
// Prints one line per check, "ok" or "CHECK", and exits 1 if anything needs a look.
import "dotenv/config";
import pg from "pg";

/** Tables with an is_sample flag (prisma/schema.prisma). */
const SAMPLE_TABLES = [
  "projects",
  "project_partners",
  "volunteer_sessions",
  "project_problems",
  "donors",
  "transactions",
  "reconciliation_drafts",
  "reconciliations",
  "updates",
  "emergency_items",
  "events",
];

const CHECKS = [
  ...SAMPLE_TABLES.map((t) => ({
    name: `no SAMPLE rows in ${t}`,
    sql: `SELECT count(*)::int AS n FROM public.${t} WHERE is_sample`,
    ok: (n) => n === 0,
  })),
  {
    name: "every public receipt is a redacted copy",
    sql: `SELECT count(*)::int AS n FROM public.documents
          WHERE kind = 'receipt' AND is_public AND redacted_from IS NULL`,
    ok: (n) => n === 0,
  },
  {
    name: "no bank statement is public",
    sql: `SELECT count(*)::int AS n FROM public.documents WHERE kind = 'bank_statement' AND is_public`,
    ok: (n) => n === 0,
  },
  {
    name: "every public photo of people has a photo consent in force",
    sql: `SELECT count(*)::int AS n FROM public.documents d
          LEFT JOIN public.consents c ON c.id = d.photo_consent_id
          WHERE d.is_public AND d.shows_people
            AND (c.id IS NULL OR c.purpose <> 'photo' OR c.given_on > current_date
                 OR (c.withdrawn_on IS NOT NULL AND c.withdrawn_on <= current_date))`,
    ok: (n) => n === 0,
  },
  {
    name: "no money entries waiting for approval",
    sql: `SELECT count(*)::int AS n FROM public.transactions WHERE status = 'pending'`,
    ok: (n) => n === 0,
  },
  {
    name: "latest bank check for each set of books has no unexplained difference",
    sql: `SELECT count(*)::int AS n FROM (
            SELECT DISTINCT ON (bucket) bucket, difference_cents, explanation
            FROM public.reconciliations ORDER BY bucket, month DESC, checked_at DESC
          ) r WHERE difference_cents <> 0 AND coalesce(trim(explanation), '') = ''`,
    ok: (n) => n === 0,
  },
  {
    name: "at least one bank check is recorded (books match the statements)",
    sql: `SELECT count(*)::int AS n FROM public.reconciliations`,
    ok: (n) => n > 0,
  },
  {
    name: "at least two active admins (one can reset the other's two-factor)",
    sql: `SELECT count(*)::int AS n FROM public.users WHERE active AND 'admin' = ANY(roles)`,
    ok: (n) => n >= 2,
  },
  {
    name: "WhatsApp channel link set in Settings (or NEXT_PUBLIC_WHATSAPP_CHANNEL_URL)",
    sql: `SELECT count(*)::int AS n FROM public.site_settings WHERE coalesce(whatsapp_url, '') <> ''`,
    ok: (n) => n > 0 || Boolean(process.env.NEXT_PUBLIC_WHATSAPP_CHANNEL_URL?.trim()),
  },
  {
    name: "emergency mode is off",
    sql: `SELECT count(*)::int AS n FROM public.site_settings WHERE emergency_mode`,
    ok: (n) => n === 0,
  },
];

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DIRECT_URL or DATABASE_URL is not set.");
  process.exit(1);
}
const client = new pg.Client({ connectionString });
await client.connect();
let problems = 0;
try {
  await client.query("BEGIN READ ONLY");
  for (const check of CHECKS) {
    const n = (await client.query(check.sql)).rows[0].n;
    const ok = check.ok(n);
    if (!ok) problems++;
    console.log(`${ok ? "ok   " : "CHECK"}  ${check.name} (${n})`);
  }
  await client.query("ROLLBACK");
} finally {
  await client.end();
}
console.log(problems ? `\n${problems} to look at.` : "\nAll pre-flight checks pass.");
process.exit(problems ? 1 : 0);
