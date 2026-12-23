import { canEnterMoney } from "@/lib/auth/roles";
import { requireStaff } from "@/lib/auth/staff";
import { importTemplateCsv } from "@/lib/money-import";

/** The spreadsheet template: the column headings and one SAMPLE row. */
export async function GET() {
  const staff = await requireStaff("money");
  if (!canEnterMoney(staff.roles)) return new Response("Not part of your role.", { status: 403 });
  return new Response(`\uFEFF${importTemplateCsv()}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="money-import-template.csv"',
      "Cache-Control": "private, no-store",
    },
  });
}
