import { connection, type NextRequest } from "next/server";
import { signedPhotoUrl } from "@/lib/files.server";
import { findPublicIssuePhoto } from "@/lib/issues.server";
import { photoWidthFrom } from "@/lib/photo-src";

// A reported problem's photo: only while the report is published and staff have ticked
// the photo as showing nothing private. Then a redirect to a short-lived signed link in the
// private bucket, as /files/<id> does. Anything else is a plain 404.
// ?w=480 or ?w=960 asks for the lighter WebP copy.
export async function GET(req: NextRequest, ctx: RouteContext<"/files/issues/[id]">) {
  await connection();
  const { id } = await ctx.params;
  const text = (body: string, status: number) =>
    new Response(body, {
      status,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });

  let path: string | null;
  try {
    path = await findPublicIssuePhoto(id);
  } catch (error) {
    console.error("Issue photo: could not look it up", error);
    return text("The photo couldn't be loaded just now. Please try again soon.", 503);
  }
  if (!path) return text("No such photo.", 404);

  try {
    const url = await signedPhotoUrl(path, photoWidthFrom(req.nextUrl.searchParams.get("w")));
    return new Response(null, {
      status: 302,
      headers: { Location: url, "Cache-Control": "private, max-age=300" },
    });
  } catch (error) {
    console.error("Issue photo: could not sign a link", error);
    return text("The photo couldn't be loaded just now. Please try again soon.", 503);
  }
}
