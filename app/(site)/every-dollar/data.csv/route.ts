import { connection, type NextRequest } from "next/server";
import { ledgerCsv, parseMoneyView, SCOPE_LABELS } from "@/lib/every-dollar";
import { getLedger } from "@/lib/every-dollar.server";
import { siteUrl } from "@/lib/site";

// The public ledger as a spreadsheet: the same approved entries and the same views
// (?books=, ?project=) as /every-dollar, and nothing private (see ledgerCsv).
export async function GET(req: NextRequest) {
  await connection();
  const view = parseMoneyView(Object.fromEntries(req.nextUrl.searchParams));
  try {
    const { entries } = await getLedger(view);
    const name = view.project ?? SCOPE_LABELS[view.scope].toLowerCase().replace(/[^a-z]+/g, "-");
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Dominica" }).format(
      new Date(),
    );
    return new Response(ledgerCsv(entries, siteUrl()), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="every-dollar-${name.replace(/^-|-$/g, "")}-${day}.csv"`,
        "Cache-Control": "public, max-age=60",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Every Dollar CSV: could not load the ledger", error);
    return new Response("The data couldn't be loaded just now. Please try again soon.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
}
