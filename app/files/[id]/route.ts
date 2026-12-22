import { connection, type NextRequest } from "next/server";
import { findPublicFile, signedFileUrl } from "@/lib/files.server";

// A public file (an approved project photo, a copy of a letter, a redacted receipt): checks
// it may be shown, then redirects to a short-lived signed link in the private bucket.
// Anything else, including files that were public and no longer are, is a plain 404.
export async function GET(_req: NextRequest, ctx: RouteContext<"/files/[id]">) {
  await connection();
  const { id } = await ctx.params;
  const text = (body: string, status: number) =>
    new Response(body, {
      status,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });

  let file;
  try {
    file = await findPublicFile(id);
  } catch (error) {
    console.error("Public file: could not look it up", error);
    return text("The file couldn't be loaded just now. Please try again soon.", 503);
  }
  if (!file) return text("No such file.", 404);

  try {
    const url = await signedFileUrl(file.storagePath);
    return new Response(null, {
      status: 302,
      // Cache the redirect for less time than the signed link lasts.
      headers: { Location: url, "Cache-Control": "private, max-age=300" },
    });
  } catch (error) {
    console.error("Public file: could not sign a link", error);
    return text("The file couldn't be loaded just now. Please try again soon.", 503);
  }
}
