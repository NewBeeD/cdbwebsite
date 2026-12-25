import type { NextRequest } from "next/server";
import { requireStaff } from "@/lib/auth/staff";
import { sendListCsv } from "@/lib/news";
import { getSendList } from "@/lib/news.server";

/** The send list for one channel (?channel=email or whatsapp): confirmed, not stopped. Admin only. */
export async function GET(request: NextRequest) {
  await requireStaff("subscribers");
  const channel = request.nextUrl.searchParams.get("channel") === "whatsapp" ? "whatsapp" : "email";
  const rows = await getSendList(channel);
  return new Response(`\uFEFF${sendListCsv(channel, rows)}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="news-${channel}-list.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
