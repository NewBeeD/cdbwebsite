import { connection, type NextRequest } from "next/server";
import { canAccess, canEditProjectWork } from "@/lib/auth/roles";
import { requireStaff } from "@/lib/auth/staff";
import { getDb } from "@/lib/db";
import { downloadFile } from "@/lib/files.server";

// Staff-only view of a private file. Money files (an original receipt, its redacted copy, a
// bank statement) only for the money roles (the person checking a bank check needs to see
// the statement). Photos and documents for content staff: editors see all of them, a
// project lead only their own projects'. Streamed through the server (never a link into
// Storage) and not cached.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_req: NextRequest, ctx: RouteContext<"/admin/files/[id]">) {
  await connection();
  const staff = await requireStaff();
  const { id } = await ctx.params;
  const text = (body: string, status: number) =>
    new Response(body, {
      status,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  if (!UUID.test(id)) return text("No such file.", 404);

  const doc = await getDb().document.findUnique({
    where: { id },
    select: {
      kind: true,
      storagePath: true,
      mimeType: true,
      project: { select: { leadId: true } },
      update: { select: { project: { select: { leadId: true } } } },
    },
  });
  if (!doc) return text("No such file.", 404);
  const moneyFile = doc.kind === "receipt" || doc.kind === "bank_statement";
  const allowed = moneyFile
    ? canAccess(staff.roles, "money")
    : canEditProjectWork(staff, doc.project ?? doc.update?.project ?? null);
  // Same answer as a missing file: don't confirm that it exists.
  if (!allowed) return text("No such file.", 404);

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
