import { connection, type NextRequest } from "next/server";
import { requireStaff } from "@/lib/auth/staff";
import { downloadFile } from "@/lib/files.server";
import { getIssueAdmin } from "@/lib/get-involved.server";

// Staff-only view of a report's photo, before (or without) it going public. Streamed
// through the server, never a link into Storage, and not cached.
export async function GET(_req: NextRequest, ctx: RouteContext<"/admin/issues/[number]/photo">) {
  await connection();
  await requireStaff("issues");
  const { number } = await ctx.params;
  const text = (body: string, status: number) =>
    new Response(body, {
      status,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  const issue = await getIssueAdmin(Number(number));
  if (!issue?.photoPath) return text("No such photo.", 404);
  try {
    const data = await downloadFile(issue.photoPath);
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": "image/jpeg",
        "Content-Disposition": "inline",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Issue photo (staff): could not read it", error);
    return text("The photo couldn't be loaded just now. Try again soon.", 503);
  }
}
