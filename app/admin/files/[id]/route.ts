import { connection, type NextRequest } from "next/server";
import { requireStaff } from "@/lib/auth/staff";
import { getDb } from "@/lib/db";
import { downloadFile } from "@/lib/files.server";

// Staff-only view of a private money file: an original receipt, its redacted copy, or a
// bank statement. Streamed through the server (never a link into Storage), not cached, and
// only for the money roles (the person checking a bank check needs to see the statement).
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_req: NextRequest, ctx: RouteContext<"/admin/files/[id]">) {
  await connection();
  await requireStaff("money");
  const { id } = await ctx.params;
  const text = (body: string, status: number) =>
    new Response(body, {
      status,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  if (!UUID.test(id)) return text("No such file.", 404);

  const doc = await getDb().document.findUnique({
    where: { id },
    select: { kind: true, storagePath: true, mimeType: true },
  });
  if (!doc || (doc.kind !== "receipt" && doc.kind !== "bank_statement")) {
    return text("No such file.", 404);
  }

  try {
    const data = await downloadFile(doc.storagePath);
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": doc.mimeType,
        "Content-Disposition": "inline",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
      },
    });
  } catch (error) {
    console.error("Staff file: could not read it", error);
    return text("The file couldn't be loaded just now. Try again soon.", 503);
  }
}
