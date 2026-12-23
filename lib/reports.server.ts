import "server-only";
import { randomUUID } from "node:crypto";
import { cacheLife, cacheTag } from "next/cache";
import type { Staff } from "./auth/staff";
import { getDb, withActor } from "./db";
import {
  PUBLIC_LEDGER_SQL,
  PUBLIC_RECONCILIATIONS_SQL,
  SCOPE_BUCKETS,
  toPublicEntry,
  toPublicReconciliation,
  type LedgerRow,
  type MoneyScope,
  type ReconciliationRow,
} from "./every-dollar";
import { removeFiles, uploadFile } from "./files.server";
import { getTrackerProjects } from "./projects.server";
import { PUBLIC_DATA_TAG } from "./public-data";
import { renderFullReport, renderSummarySheet } from "./report-pdf";
import {
  buildReport,
  latestByMonth,
  reportTitle,
  type MonthReports,
  type ReportData,
  type ReportFormat,
  type ReportRequest,
  type SavedReport,
} from "./reports";
import { siteUrl } from "./site";

// The monthly report's reads and its one write. Money comes only through PUBLIC_LEDGER_SQL
// (approved entries, consented names), the same read as Every Dollar, so a report can never
// show anything the public page doesn't. Callers have already passed requireStaff("reports").

/** The figures for one report, read fresh (not cached) for the admin. */
export async function getReportData(
  req: ReportRequest,
  generatedAt = new Date(),
): Promise<ReportData> {
  const db = getDb();
  const buckets = [...SCOPE_BUCKETS[req.books]];
  const [rows, checks, projects] = await Promise.all([
    db.$queryRawUnsafe<LedgerRow[]>(PUBLIC_LEDGER_SQL, buckets, null),
    db.$queryRawUnsafe<ReconciliationRow[]>(PUBLIC_RECONCILIATIONS_SQL, buckets),
    getTrackerProjects(),
  ]);
  return buildReport({
    books: req.books,
    month: req.month,
    entries: rows.map(toPublicEntry),
    checks: checks.map(toPublicReconciliation),
    projects,
    generatedAt,
  });
}

export async function renderReport(
  data: ReportData,
  req: ReportRequest,
  format: ReportFormat,
): Promise<Uint8Array> {
  const url = siteUrl();
  return format === "full"
    ? renderFullReport(data, { siteUrl: url })
    : renderSummarySheet(data, {
        siteUrl: url,
        askInPerson: req.askInPerson,
        whatsApp: req.whatsApp,
      });
}

/**
 * Make both PDFs and save them as public documents. The database checks who may do this,
 * makes them public and stamps the time; saved reports are never changed or deleted.
 */
export async function saveReports(staff: Staff, req: ReportRequest): Promise<{ ids: string[] }> {
  const data = await getReportData(req);
  const formats: ReportFormat[] = ["full", "summary"];
  const files = await Promise.all(
    formats.map(async (format) => ({
      format,
      path: `reports/${req.month.slice(0, 7)}/${randomUUID()}.pdf`,
      pdf: Buffer.from(await renderReport(data, req, format)),
    })),
  );
  const uploaded: string[] = [];
  try {
    for (const f of files) {
      await uploadFile(f.path, f.pdf, "application/pdf");
      uploaded.push(f.path);
    }
    const ids = await withActor(staff.id, async (tx) => {
      const out: string[] = [];
      for (const f of files) {
        const doc = await tx.document.create({
          data: {
            kind: "report",
            title: reportTitle(req.books, req.month, f.format),
            storagePath: f.path,
            mimeType: "application/pdf",
            uploadedById: staff.id,
            reportBooks: req.books,
            reportMonth: new Date(`${req.month}T00:00:00Z`),
            reportFormat: f.format,
          },
          select: { id: true },
        });
        out.push(doc.id);
      }
      return out;
    });
    return { ids };
  } catch (error) {
    await removeFiles(uploaded);
    throw error;
  }
}

const reportSelect = {
  id: true,
  title: true,
  reportBooks: true,
  reportMonth: true,
  reportFormat: true,
  approvedAt: true,
  createdAt: true,
} as const;

type ReportRow = {
  id: string;
  title: string;
  reportBooks: string | null;
  reportMonth: Date | null;
  reportFormat: ReportFormat | null;
  approvedAt: Date | null;
  createdAt: Date;
};

function toSaved(r: ReportRow): SavedReport {
  return {
    id: r.id,
    books: r.reportBooks as MoneyScope,
    month: r.reportMonth!.toISOString().slice(0, 10),
    format: r.reportFormat!,
    title: r.title,
    savedAt: r.approvedAt ?? r.createdAt,
  };
}

/** Every saved report, newest first, with who saved it (admin list). */
export async function getAdminReports() {
  const rows = await getDb().document.findMany({
    where: { kind: "report", reportMonth: { not: null } },
    orderBy: [{ reportMonth: "desc" }, { createdAt: "desc" }],
    take: 300,
    select: { ...reportSelect, uploadedBy: { select: { displayName: true } } },
  });
  return rows.map((r) => ({ ...toSaved(r), savedBy: r.uploadedBy.displayName }));
}

/** Published reports for one set of books (Every Dollar). Call after `await connection()`. */
export async function getPublicReports(books: MoneyScope): Promise<MonthReports[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(PUBLIC_DATA_TAG);
  const rows = await getDb().document.findMany({
    where: { kind: "report", isPublic: true, reportBooks: books, reportMonth: { not: null } },
    orderBy: { createdAt: "desc" },
    take: 200,
    select: reportSelect,
  });
  return latestByMonth(rows.map(toSaved));
}
