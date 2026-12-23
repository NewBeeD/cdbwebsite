import { connection, type NextRequest } from "next/server";
import { requireStaff } from "@/lib/auth/staff";
import { dominicaToday } from "@/lib/money-entry";
import { getReportData, renderReport } from "@/lib/reports.server";
import { parseReportRequest, reportFileName, type ReportFormat } from "@/lib/reports";

/**
 * A report as it would be saved, without saving it: anyone in the reports section can look
 * before the treasurer publishes. Never cached; it carries nothing the public page doesn't.
 */
export async function GET(req: NextRequest) {
  await connection();
  await requireStaff("reports");
  const params = Object.fromEntries(req.nextUrl.searchParams);
  const parsed = parseReportRequest(params, dominicaToday());
  const format: ReportFormat = params.format === "summary" ? "summary" : "full";
  if (!parsed.ok) {
    return new Response(`Can't make that report: ${Object.values(parsed.errors).join(" ")}`, {
      status: 400,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  const data = await getReportData(parsed.value);
  const pdf = await renderReport(data, parsed.value, format);
  const name = `preview-${reportFileName(parsed.value.books, parsed.value.month, format)}`;
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${name}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
