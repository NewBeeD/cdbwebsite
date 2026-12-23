import { PDFDocument, StandardFonts } from "pdf-lib";
import { describe, expect, it } from "vitest";
import type { PublicEntry, PublicReconciliation } from "./every-dollar";
import { pdfText, renderFullReport, renderSummarySheet, wrapText } from "./report-pdf";
import {
  buildReport,
  chartMonths,
  latestByMonth,
  parseReportRequest,
  projectDetail,
  projectLine,
  reportQuery,
  toReportProject,
  type ReportProjectInput,
  type SavedReport,
} from "./reports";

let n = 0;
function entry(
  p: Partial<PublicEntry> & Pick<PublicEntry, "direction" | "occurredOn">,
): PublicEntry {
  n++;
  return {
    id: `id-${n}`,
    number: n,
    bucket: "campaign",
    amountCents: 10_000,
    feesCents: 0,
    originalCurrency: "XCD",
    originalAmountMinor: p.amountCents ?? 10_000,
    fxRate: "1",
    method: "cash",
    isEstimate: false,
    category: p.direction === "out" ? "materials" : null,
    description: "SAMPLE entry",
    project: null,
    donorName: p.direction === "in" ? "Anonymous donor" : null,
    donorLocation: null,
    payee: { kind: "business", name: "SAMPLE Hardware", workersCount: null, workDays: null },
    correctsNumber: null,
    enteredByRoles: ["treasurer"],
    approvedByRoles: ["reviewer"],
    approvedAt: new Date("2026-12-01T12:00:00Z"),
    isSample: false,
    receiptId: null,
    ...p,
  };
}

function project(p: Partial<ReportProjectInput> = {}): ReportProjectInput {
  return {
    name: "SAMPLE Court",
    villages: ["colihaut"],
    place: null,
    status: "in_progress",
    holdReason: null,
    bucket: "campaign",
    isSample: false,
    milestones: [
      { title: "Fence", done: true },
      { title: "Floor", done: true },
      { title: "Lights", done: false },
    ],
    actions: [],
    ...p,
  };
}

const GENERATED = new Date("2026-12-23T15:00:00Z");

describe("parseReportRequest", () => {
  const today = "2026-12-23";

  it("takes books and an ended month, and tidies the questions line", () => {
    const r = parseReportRequest(
      { books: "campaign", month: "2026-11", askInPerson: "  Sat 10 Jan,\n10am  ", whatsApp: "" },
      today,
    );
    expect(r).toEqual({
      ok: true,
      value: {
        books: "campaign",
        month: "2026-11-01",
        askInPerson: "Sat 10 Jan, 10am",
        whatsApp: null,
      },
    });
  });

  it("refuses this month, the future, unknown books and long lines", () => {
    expect(parseReportRequest({ books: "campaign", month: "2026-12" }, today).ok).toBe(false);
    expect(parseReportRequest({ books: "campaign", month: "2027-01" }, today).ok).toBe(false);
    expect(parseReportRequest({ books: "everything", month: "2026-11" }, today).ok).toBe(false);
    const long = parseReportRequest(
      { books: "fund", month: "2026-11", whatsApp: "x".repeat(121) },
      today,
    );
    expect(long.ok).toBe(false);
  });

  it("reads a form too, and round-trips through the preview query", () => {
    const form = new FormData();
    form.set("books", "fund");
    form.set("month", "2026-10");
    form.set("whatsApp", "767 000 0000");
    const r = parseReportRequest(form, today);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const again = parseReportRequest(
      Object.fromEntries(new URLSearchParams(reportQuery(r.value))),
      today,
    );
    expect(again).toEqual(r);
  });
});

describe("project lines", () => {
  it("are worked out from milestones, never typed", () => {
    expect(projectDetail(project())).toBe("2 of 3 milestones done (67%)");
    expect(projectDetail(project({ milestones: [] }))).toBe("No milestones set yet");
  });

  it("count advocacy actions instead of a bar", () => {
    expect(
      projectDetail(
        project({
          status: "advocating",
          actions: [{ date: "2026-01-12" }, { date: "2025-11-03" }],
        }),
      ),
    ).toBe("2 actions taken, last one 12 Jan 2026");
  });

  it("always give the reason a project is on hold", () => {
    const p = toReportProject(project({ status: "on_hold", holdReason: "Waiting for land title" }));
    expect(projectLine(p)).toBe("SAMPLE Court, Colihaut: On hold: Waiting for land title");
  });

  it("name the status and the place", () => {
    expect(projectLine(toReportProject(project()))).toBe(
      "SAMPLE Court, Colihaut: In progress. 2 of 3 milestones done (67%)",
    );
  });
});

describe("buildReport", () => {
  const entries = [
    entry({ direction: "in", occurredOn: "2026-09-05", amountCents: 50_000 }),
    entry({ direction: "out", occurredOn: "2026-10-10", amountCents: 20_000, feesCents: 500 }),
    entry({ direction: "in", occurredOn: "2026-11-02", amountCents: 30_000, feesCents: 300 }),
    entry({ direction: "out", occurredOn: "2026-11-20", amountCents: 12_000 }),
    entry({
      direction: "in",
      occurredOn: "2026-11-21",
      amountCents: 9_000,
      method: "in_kind",
      isEstimate: true,
    }),
    entry({ direction: "in", occurredOn: "2026-11-25", amountCents: 7_000, bucket: "fund" }),
    entry({ direction: "in", occurredOn: "2026-12-01", amountCents: 99_000 }),
  ];
  const checks: PublicReconciliation[] = [
    {
      bucket: "campaign",
      month: "2026-11-01",
      differenceCents: 0,
      explanation: null,
      checkedAt: GENERATED,
      isSample: false,
    },
  ];

  const data = buildReport({
    books: "campaign",
    month: "2026-11-01",
    entries,
    checks,
    projects: [project(), project({ name: "SAMPLE Fund project", bucket: "fund" })],
    generatedAt: GENERATED,
  });

  it("opens with the balance from earlier months and closes with start + in - out", () => {
    // Sept 500.00 in; Oct 200.00 out + 5.00 fee.
    expect(data.openingCents).toBe(29_500);
    expect(data.monthTotals.raisedCents).toBe(30_000);
    // 120.00 paid out + the 3.00 fee on the gift.
    expect(data.monthTotals.spentCents).toBe(12_300);
    expect(data.monthTotals.inKindCents).toBe(9_000);
    expect(data.closingCents).toBe(29_500 + 30_000 - 12_300);
  });

  it("lists only this month's entries of these books, and never the Fund's", () => {
    expect(data.moneyIn.map((e) => e.occurredOn)).toEqual(["2026-11-02", "2026-11-21"]);
    expect(data.moneyOut).toHaveLength(1);
    expect([...data.moneyIn, ...data.moneyOut].every((e) => e.bucket === "campaign")).toBe(true);
    expect(data.projects.map((p) => p.name)).toEqual(["SAMPLE Court"]);
  });

  it("shows six months of the chart ending with this month", () => {
    expect(data.chart.map((m) => m.month)).toEqual([
      "2026-06",
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
    ]);
    expect(data.chart.at(-1)).toEqual({ month: "2026-11", inCents: 30_000, outCents: 12_300 });
    expect(chartMonths([], "2026-01-01")).toHaveLength(6);
  });

  it("says which buckets were checked against the bank", () => {
    expect(data.bankChecks).toEqual([{ bucket: "campaign", check: checks[0] }]);
    const both = buildReport({
      books: "campaign-and-gifts",
      month: "2026-11-01",
      entries,
      checks,
      projects: [],
      generatedAt: GENERATED,
    });
    expect(both.bankChecks.map((b) => [b.bucket, b.check !== null])).toEqual([
      ["campaign", true],
      ["restricted", false],
    ]);
  });

  it("is marked SAMPLE when any of its data is", () => {
    expect(data.isSample).toBe(false);
    const sample = buildReport({
      books: "campaign",
      month: "2026-11-01",
      checks: [],
      generatedAt: GENERATED,
      entries: [entry({ direction: "in", occurredOn: "2026-11-03", isSample: true })],
      projects: [],
    });
    expect(sample.isSample).toBe(true);
  });

  it("wears the Fund's identity for the Fund's books", () => {
    const fund = buildReport({
      books: "fund",
      month: "2026-11-01",
      entries,
      checks,
      projects: [],
      generatedAt: GENERATED,
    });
    expect(fund.brand).toBe("fund");
    expect(fund.monthTotals.raisedCents).toBe(7_000);
    expect(fund.checkPath).toBe("/every-dollar?books=fund");
  });
});

describe("latestByMonth", () => {
  const r = (id: string, month: string, format: "full" | "summary", at: string): SavedReport => ({
    id,
    month,
    format,
    books: "campaign",
    title: id,
    savedAt: new Date(at),
  });

  it("keeps the newest of each layout per month and counts the replaced ones", () => {
    const out = latestByMonth([
      r("a", "2026-10-01", "full", "2026-11-02"),
      r("b", "2026-11-01", "full", "2026-12-02"),
      r("c", "2026-11-01", "full", "2026-12-05"),
      r("d", "2026-11-01", "summary", "2026-12-02"),
    ]);
    expect(out.map((m) => [m.month, m.full?.id, m.summary?.id ?? null, m.replaced])).toEqual([
      ["2026-11-01", "c", "d", 1],
      ["2026-10-01", "a", null, 0],
    ]);
  });
});

describe("PDF text", () => {
  it("keeps accents the standard fonts have and replaces the rest", () => {
    expect(pdfText("Kwéyòl")).toBe("Kwéyòl");
    expect(pdfText("\u2212EC$5.00 \u2248 US$2")).toBe("-EC$5.00 about  US$2");
    expect(pdfText("Ş✓")).toBe("S(done)");
    expect(pdfText("日")).toBe("?");
  });

  it("wraps to the width, breaking a word too long for a line", async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const lines = wrapText(`short words here ${"x".repeat(200)}`, font, 10, 100);
    expect(lines.length).toBeGreaterThan(3);
    for (const line of lines) expect(font.widthOfTextAtSize(line, 10)).toBeLessThanOrEqual(100);
  });
});

// Drawing many pages is slow when the PGlite suites run beside it.
describe("rendering", { timeout: 60_000 }, () => {
  const many = Array.from({ length: 120 }, (_, i) =>
    entry({
      direction: i % 2 ? "out" : "in",
      occurredOn: "2026-11-15",
      description: `SAMPLE line ${i}`,
      isSample: true,
    }),
  );
  const projects = Array.from({ length: 40 }, (_, i) =>
    project({ name: `SAMPLE project number ${i} with quite a long name`, isSample: true }),
  );
  const data = buildReport({
    books: "campaign",
    month: "2026-11-01",
    entries: many,
    checks: [],
    projects,
    generatedAt: GENERATED,
  });

  it("makes a full report over as many pages as it needs", async () => {
    const pdf = await PDFDocument.load(
      await renderFullReport(data, { siteUrl: "https://example.test" }),
    );
    expect(pdf.getPageCount()).toBeGreaterThan(2);
    expect(pdf.getTitle()).toBe("Monthly report, November 2026: Campaign only");
  });

  it("keeps the notice-board summary to ONE page, however many projects", async () => {
    const pdf = await PDFDocument.load(
      await renderSummarySheet(data, {
        siteUrl: "https://example.test",
        askInPerson: null,
        whatsApp: "767 000 0000",
      }),
    );
    expect(pdf.getPageCount()).toBe(1);
  });

  it("draws an empty month too", async () => {
    const empty = buildReport({
      books: "fund",
      month: "2026-11-01",
      entries: [],
      checks: [],
      projects: [],
      generatedAt: GENERATED,
    });
    const full = await PDFDocument.load(
      await renderFullReport(empty, { siteUrl: "https://example.test" }),
    );
    expect(full.getPageCount()).toBeGreaterThanOrEqual(1);
  });
});
