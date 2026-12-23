/**
 * The monthly report (plan, sections 5 and "Transparency for people without internet"):
 * what goes into the full PDF report and the one-page notice-board summary, worked out from
 * APPROVED money only (the same public read as Every Dollar). Pure, so it can be tested; the
 * database reads and saving live in reports.server.ts, the drawing in report-pdf.ts.
 */

import { formatDate } from "./dates";
import {
  SCOPES,
  SCOPE_BUCKETS,
  SCOPE_LABELS,
  SCOPE_TOTAL_LABELS,
  everyDollarHref,
  formatMonth,
  monthlyInOut,
  summariseEntries,
  type Bucket,
  type MonthTotals,
  type MoneyScope,
  type PublicEntry,
  type PublicReconciliation,
} from "./every-dollar";
import type { MoneySummary } from "./ledger";
import { recentEndedMonths } from "./money-entry";
import type { DbProjectStatus, Village } from "./places";
import { placeLabel, toDesignStatus } from "./places";
import { computeProgress } from "./progress";
import { STATUS_LABELS } from "./design/status";

export const REPORTS_ADMIN_PATH = "/admin/reports";

export type ReportFormat = "full" | "summary";

export const REPORT_FORMAT_LABELS: Record<ReportFormat, string> = {
  full: "Full monthly report",
  summary: "One-page notice-board summary",
};

/** How many months back the admin can pick. */
export const REPORT_MONTHS_BACK = 24;

/** How many months the full report's chart shows, ending with the report's month. */
export const CHART_MONTHS = 6;

/** Longest "ask in person" or WhatsApp line accepted. */
export const ASK_MAX = 120;

// ---------------------------------------------------------------------------
// What the admin asked for
// ---------------------------------------------------------------------------

export type ReportRequest = {
  books: MoneyScope;
  /** "YYYY-MM-01", a month that has ended. */
  month: string;
  /** "Saturday 10 January, 10am, Colihaut Community Centre". Null leaves "___" on the sheet. */
  askInPerson: string | null;
  /** A WhatsApp number or link. Null leaves "___" on the sheet. */
  whatsApp: string | null;
};

type Params = Record<string, string | string[] | undefined> | FormData;

function get(params: Params, name: string): string {
  const v = params instanceof FormData ? params.get(name) : params[name];
  const s = Array.isArray(v) ? v[0] : v;
  return typeof s === "string" ? s : "";
}

/** One line of plain text: no control characters, spaces collapsed. */
export function cleanLine(raw: string): string {
  return raw
    .replace(/[\p{Cc}\p{Cf}]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseReportRequest(
  params: Params,
  today: string,
): { ok: true; value: ReportRequest } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const books = get(params, "books").trim();
  if (!(SCOPES as readonly string[]).includes(books)) errors.books = "Choose which books.";

  const rawMonth = get(params, "month").trim();
  const allowed = recentEndedMonths(today, REPORT_MONTHS_BACK);
  const month = allowed.includes(rawMonth) ? `${rawMonth}-01` : null;
  if (!month) errors.month = "Choose a month that has ended.";

  const askInPerson = cleanLine(get(params, "askInPerson"));
  const whatsApp = cleanLine(get(params, "whatsApp"));
  if (askInPerson.length > ASK_MAX) errors.askInPerson = `Keep it under ${ASK_MAX} characters.`;
  if (whatsApp.length > ASK_MAX) errors.whatsApp = `Keep it under ${ASK_MAX} characters.`;

  if (Object.keys(errors).length || !month) return { ok: false, errors };
  return {
    ok: true,
    value: {
      books: books as MoneyScope,
      month,
      askInPerson: askInPerson || null,
      whatsApp: whatsApp || null,
    },
  };
}

/** The query string that asks for this report again (preview links). */
export function reportQuery(r: ReportRequest, format?: ReportFormat): string {
  const q = new URLSearchParams({ books: r.books, month: r.month.slice(0, 7) });
  if (r.askInPerson) q.set("askInPerson", r.askInPerson);
  if (r.whatsApp) q.set("whatsApp", r.whatsApp);
  if (format) q.set("format", format);
  return q.toString();
}

/** "Monthly report, November 2026: Campaign + project gifts" */
export function reportTitle(books: MoneyScope, month: string, format: ReportFormat): string {
  const what = format === "full" ? "Monthly report" : "Notice-board summary";
  return `${what}, ${formatMonth(month)}: ${SCOPE_LABELS[books]}`;
}

/** "report-2026-11-campaign-and-gifts-summary.pdf" */
export function reportFileName(books: MoneyScope, month: string, format: ReportFormat): string {
  return `report-${month.slice(0, 7)}-${books}-${format}.pdf`;
}

// ---------------------------------------------------------------------------
// Projects, one line each
// ---------------------------------------------------------------------------

export type ReportProjectInput = {
  name: string;
  villages: readonly Village[];
  place: string | null;
  status: DbProjectStatus;
  holdReason: string | null;
  bucket: Bucket;
  isSample: boolean;
  milestones: readonly { title: string; done: boolean; weight?: number | null }[];
  /** Advocacy actions; `date` is "YYYY-MM-DD". */
  actions: readonly { date: string }[];
};

export type ReportProject = {
  name: string;
  where: string;
  statusLabel: string;
  /** "3 of 5 milestones done (60%)", "5 actions taken, last one 12 Jan 2026", "On hold: ..." */
  detail: string;
  isSample: boolean;
};

/** The progress part of a project's line: always from milestones, never typed. */
export function projectDetail(p: ReportProjectInput): string {
  if (p.status === "on_hold") return `On hold: ${p.holdReason?.trim() || "reason to be added"}`;
  if (p.status === "advocating") {
    const n = p.actions.length;
    if (!n) return "No actions taken yet";
    const last = [...p.actions]
      .map((a) => a.date)
      .sort()
      .at(-1)!;
    return `${n} ${n === 1 ? "action" : "actions"} taken, last one ${formatDate(last)}`;
  }
  const progress = computeProgress(p.milestones);
  if (progress.total === 0) return "No milestones set yet";
  const noun = progress.total === 1 ? "milestone" : "milestones";
  return `${progress.done} of ${progress.total} ${noun} done (${progress.percent}%)`;
}

export function toReportProject(p: ReportProjectInput): ReportProject {
  return {
    name: p.name,
    where: placeLabel(p.villages, p.place),
    statusLabel: STATUS_LABELS[toDesignStatus(p.status)],
    detail: projectDetail(p),
    isSample: p.isSample,
  };
}

/** "Basketball court (Colihaut): In progress. 3 of 5 milestones done (60%)" */
export function projectLine(p: ReportProject): string {
  const where = p.where ? `, ${p.where}` : "";
  // On hold already says so in its detail.
  return p.detail.startsWith(`${p.statusLabel}:`)
    ? `${p.name}${where}: ${p.detail}`
    : `${p.name}${where}: ${p.statusLabel}. ${p.detail}`;
}

// ---------------------------------------------------------------------------
// The report's figures
// ---------------------------------------------------------------------------

export type BankCheckLine = {
  bucket: Bucket;
  check: PublicReconciliation | null;
};

export type ReportData = {
  books: MoneyScope;
  /** "Campaign + project gifts" */
  booksLabel: string;
  /** What the totals are totals of (never added up unlabelled). */
  booksNote: string;
  /** The Fund's report carries the Fund's name, never the campaign's. */
  brand: "campaign" | "fund";
  /** "YYYY-MM-01" */
  month: string;
  /** "November 2026" */
  monthLabel: string;
  /** Bank balance from approved entries at the start of the month. */
  openingCents: number;
  /** This month's approved money (in-kind beside the totals, fees counted as spending). */
  monthTotals: MoneySummary;
  /** openingCents + this month's balance. */
  closingCents: number;
  /** This month's approved entries, by entry number. */
  moneyIn: PublicEntry[];
  moneyOut: PublicEntry[];
  /** The last CHART_MONTHS months up to this one, oldest first, quiet months as zero. */
  chart: MonthTotals[];
  /** Each bucket's bank check for this month (null: not checked yet). */
  bankChecks: BankCheckLine[];
  projects: ReportProject[];
  /** Any SAMPLE entry or project: the PDF says so in large type. */
  isSample: boolean;
  generatedAt: Date;
  /** Where the public can check every entry, as a path. */
  checkPath: string;
};

function shiftMonth(ym: string, by: number): string {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
}

/** CHART_MONTHS months ending with `month`, zero-filled. */
export function chartMonths(entries: readonly PublicEntry[], month: string): MonthTotals[] {
  const ym = month.slice(0, 7);
  const upTo = entries.filter((e) => e.occurredOn.slice(0, 7) <= ym);
  const byMonth = new Map(monthlyInOut(upTo).map((t) => [t.month, t]));
  const out: MonthTotals[] = [];
  for (let i = CHART_MONTHS - 1; i >= 0; i--) {
    const m = shiftMonth(ym, -i);
    out.push(byMonth.get(m) ?? { month: m, inCents: 0, outCents: 0 });
  }
  return out;
}

/**
 * Everything one report shows. `entries` are the approved public entries of the report's
 * buckets (any month: earlier ones make the opening balance), `checks` their bank checks,
 * `projects` every project (only those kept in these books are listed).
 */
export function buildReport(input: {
  books: MoneyScope;
  month: string;
  entries: readonly PublicEntry[];
  checks: readonly PublicReconciliation[];
  projects: readonly ReportProjectInput[];
  generatedAt: Date;
}): ReportData {
  const { books, month } = input;
  const buckets = SCOPE_BUCKETS[books];
  const ym = month.slice(0, 7);
  const entries = input.entries.filter((e) => buckets.includes(e.bucket));
  const before = entries.filter((e) => e.occurredOn < month);
  const during = entries
    .filter((e) => e.occurredOn.slice(0, 7) === ym)
    .sort((a, b) => a.number - b.number);
  const openingCents = summariseEntries(before).balanceCents;
  const monthTotals = summariseEntries(during);
  const projects = input.projects.filter((p) => buckets.includes(p.bucket));

  return {
    books,
    booksLabel: SCOPE_LABELS[books],
    booksNote: SCOPE_TOTAL_LABELS[books],
    brand: books === "fund" ? "fund" : "campaign",
    month,
    monthLabel: formatMonth(month),
    openingCents,
    monthTotals,
    closingCents: openingCents + monthTotals.balanceCents,
    moneyIn: during.filter((e) => e.direction === "in"),
    moneyOut: during.filter((e) => e.direction === "out"),
    chart: chartMonths(entries, month),
    bankChecks: buckets.map((bucket) => ({
      bucket,
      check: input.checks.find((c) => c.bucket === bucket && c.month.slice(0, 7) === ym) ?? null,
    })),
    projects: projects.map(toReportProject),
    isSample: [...before, ...during].some((e) => e.isSample) || projects.some((p) => p.isSample),
    generatedAt: input.generatedAt,
    checkPath: everyDollarHref({ scope: books }),
  };
}

// ---------------------------------------------------------------------------
// Saved reports
// ---------------------------------------------------------------------------

export type SavedReport = {
  id: string;
  books: MoneyScope;
  /** "YYYY-MM-01" */
  month: string;
  format: ReportFormat;
  title: string;
  savedAt: Date;
};

export type MonthReports = {
  /** "YYYY-MM-01" */
  month: string;
  full: SavedReport | null;
  summary: SavedReport | null;
  /** Older versions of this month's reports (a newer one was made later). */
  replaced: number;
};

/** One month per row, newest first, each with the latest version of each layout. */
export function latestByMonth(reports: readonly SavedReport[]): MonthReports[] {
  const byMonth = new Map<string, MonthReports>();
  const sorted = [...reports].sort((a, b) => b.savedAt.getTime() - a.savedAt.getTime());
  for (const r of sorted) {
    const m = byMonth.get(r.month) ?? { month: r.month, full: null, summary: null, replaced: 0 };
    if (m[r.format]) m.replaced++;
    else m[r.format] = r;
    byMonth.set(r.month, m);
  }
  return [...byMonth.values()].sort((a, b) => b.month.localeCompare(a.month));
}
