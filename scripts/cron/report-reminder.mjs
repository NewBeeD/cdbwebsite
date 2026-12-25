// Monthly report reminder (scheduled job "report-reminder", the 3rd and the 10th).
// Reads which monthly reports for last month are already published (documents with
// kind = report; read only) and emails the admin what is still to do at /admin/reports.
// On the 10th it only writes if nothing at all has been published for that month.
//
//   DATABASE_URL=... node scripts/cron/report-reminder.mjs

import pg from "pg";
import { baseUrl, isMain, notifyAdmin } from "./notify.mjs";

/** The books a report can cover (SCOPES / SCOPE_LABELS in lib/every-dollar.ts). */
export const REPORT_BOOKS = {
  "campaign-and-gifts": "Campaign + project gifts",
  campaign: "Campaign only",
  restricted: "Project gifts only",
  fund: "The Fund",
};

/** Today's date in Dominica, as "YYYY-MM-DD". */
export function dominicaToday(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Dominica" }).format(now);
}

/** The first day of the month before `today` ("2026-12-03" -> "2026-11-01"). */
export function lastMonth(today) {
  const [y, m] = today.split("-").map(Number);
  const year = m === 1 ? y - 1 : y;
  const month = m === 1 ? 12 : m - 1;
  return `${year}-${String(month).padStart(2, "0")}-01`;
}

/** "2026-11-01" -> "November 2026". */
export function monthName(month) {
  return new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${month}T00:00:00Z`));
}

/**
 * The reminder to send, or null when none is needed.
 * @param {{ today: string, published: string[], adminUrl: string }} input
 *   published: the report_books values that already have a report for last month.
 */
export function reminderFor({ today, published, adminUrl }) {
  const month = lastMonth(today);
  const day = Number(today.slice(8, 10));
  const done = Object.keys(REPORT_BOOKS).filter((b) => published.includes(b));
  // First reminder: always. Later ones: only if nothing has gone out for the month.
  if (day > 3 && done.length > 0) return null;
  const label = monthName(month);
  const lines = [
    `It's time to publish the monthly money report for ${label}.`,
    "",
    done.length
      ? `Already published for ${label}: ${done.map((b) => REPORT_BOOKS[b]).join(", ")}.`
      : `Nothing has been published for ${label} yet.`,
    "",
    "1. Make sure every entry for the month is entered and approved.",
    "2. Do the bank check (Money > Bank check) once the statement arrives.",
    `3. Go to ${adminUrl}, pick the books and ${label}, preview, then "Publish both reports".`,
    "4. Print the one-page sheet for the notice boards in Colihaut, Dublanc and Bioche.",
    "",
    "Fund books need a board member to publish.",
  ];
  return {
    subject: done.length
      ? `Monthly report for ${label}: check the other books`
      : `Reminder: publish the monthly report for ${label}`,
    text: lines.join("\n"),
  };
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("DATABASE_URL is not set.");
    process.exit(1);
  }
  const today = dominicaToday();
  const client = new pg.Client({ connectionString });
  await client.connect();
  let published;
  try {
    const { rows } = await client.query(
      "SELECT DISTINCT report_books FROM documents WHERE kind = 'report' AND report_month = $1::date",
      [lastMonth(today)],
    );
    published = rows.map((r) => r.report_books).filter(Boolean);
  } finally {
    await client.end();
  }
  const reminder = reminderFor({
    today,
    published,
    adminUrl: `${baseUrl() ?? "the site"}/admin/reports`,
  });
  if (!reminder) {
    console.log(`Reports for ${monthName(lastMonth(today))} are out: ${published.join(", ")}.`);
    return;
  }
  await notifyAdmin(reminder);
}

if (isMain(import.meta.url)) await main();
