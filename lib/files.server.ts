import "server-only";
import { getDb } from "./db";
import { createSupabaseAdminClient } from "./supabase/admin";
import { createLinkCache } from "./link-cache";
import { PHOTO_WIDTHS, type PhotoWidth } from "./photo-src";
import { photoVariantPath, photoVariants } from "./upload-images";

// Files live in one PRIVATE Supabase Storage bucket. Nothing in it is reachable directly:
// the public sees a file only through /files/<id>, which checks the documents table first
// (approved and public, a redacted copy for receipts, a standing consent for photos of
// people) and then hands out a short-lived signed link.

/** The Storage bucket holding every uploaded file. Keep it private in Supabase. */
export function storageBucket(): string {
  return process.env.SUPABASE_STORAGE_BUCKET?.trim() || "documents";
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** How long a signed link to a public file lasts, in seconds. */
export const SIGNED_URL_SECONDS = 60 * 60;

/**
 * The same link is handed out again for 45 minutes (lib/link-cache.ts), so a returning
 * visitor's browser can reuse the photo it already has. That leaves at least 15 minutes of
 * life in a link, well over the 5 minutes /files/<id> lets the browser keep its redirect.
 */
const links = createLinkCache(45 * 60_000);

/** Photos never change once stored (new upload = new path), so browsers may keep them a year. */
const PHOTO_CACHE_SECONDS = 60 * 60 * 24 * 365;

/** A public file's place in Storage, or null if it isn't (or is no longer) public. */
export async function findPublicFile(
  id: string,
): Promise<{ storagePath: string; mimeType: string; title: string } | null> {
  if (!UUID.test(id)) return null;
  const today = new Date(
    `${new Intl.DateTimeFormat("en-CA", { timeZone: "America/Dominica" }).format(new Date())}T00:00:00Z`,
  );
  return getDb().document.findFirst({
    where: {
      id,
      isPublic: true,
      kind: { not: "bank_statement" },
      // A receipt goes out only as its approved, redacted copy (the database checks this too).
      NOT: { kind: "receipt", redactedFromId: null },
      OR: [
        { showsPeople: false },
        {
          photoConsent: {
            purpose: "photo",
            givenOn: { lte: today },
            OR: [{ withdrawnOn: null }, { withdrawnOn: { gt: today } }],
          },
        },
      ],
    },
    select: { storagePath: true, mimeType: true, title: true },
  });
}

/** A short-lived link to the file in the private bucket. */
export async function signedFileUrl(storagePath: string): Promise<string> {
  const cached = links.get(storagePath);
  if (cached) return cached;
  const { data, error } = await createSupabaseAdminClient()
    .storage.from(storageBucket())
    .createSignedUrl(storagePath, SIGNED_URL_SECONDS);
  if (error || !data) throw error ?? new Error("No signed URL returned");
  links.set(storagePath, data.signedUrl);
  return data.signedUrl;
}

// ---------------------------------------------------------------------------
// Staff uploads (admin only: call after requireStaff)
// ---------------------------------------------------------------------------

/**
 * Put a file in the private bucket. Paths are made by the server, never typed in.
 * Sent as a Blob (a multipart upload, as a browser does): a raw Buffer body came out of the
 * Next server text-decoded, which corrupts every image (found by e2e/money.spec.ts).
 */
export async function uploadFile(
  path: string,
  data: Buffer,
  contentType: string,
  cacheSeconds = 0,
): Promise<void> {
  const blob = new Blob([new Uint8Array(data)], { type: contentType });
  const { error } = await createSupabaseAdminClient()
    .storage.from(storageBucket())
    .upload(path, blob, { contentType, upsert: false, cacheControl: String(cacheSeconds) });
  if (error) throw error;
}

/**
 * Store a cleaned photo and its smaller WebP copies (photoVariants). The copies are a
 * convenience: if one fails to save, the page falls back to the original.
 */
export async function uploadPhoto(path: string, data: Buffer, contentType: string): Promise<void> {
  await uploadFile(path, data, contentType, PHOTO_CACHE_SECONDS);
  try {
    for (const v of await photoVariants(data)) {
      await uploadFile(photoVariantPath(path, v.width), v.data, v.mimeType, PHOTO_CACHE_SECONDS);
    }
  } catch (error) {
    console.error("Saving the smaller copies of a photo failed:", error);
  }
}

/** A signed link to a photo's copy at one width, or to the original if it has none. */
export async function signedPhotoUrl(storagePath: string, width: PhotoWidth | null) {
  if (width && /\.jpe?g$/i.test(storagePath)) {
    try {
      return await signedFileUrl(photoVariantPath(storagePath, width));
    } catch {
      // Uploaded before copies were made (or the copy failed): the original will do.
    }
  }
  return signedFileUrl(storagePath);
}

/** Read a file from the private bucket (for staff pages and the redaction step). */
export async function downloadFile(path: string): Promise<Buffer> {
  const { data, error } = await createSupabaseAdminClient()
    .storage.from(storageBucket())
    .download(path);
  if (error || !data) throw error ?? new Error("No file returned");
  return Buffer.from(await data.arrayBuffer());
}

/** Remove files that are no longer referenced. Failures are logged, not thrown. */
export async function removeFiles(paths: readonly string[]): Promise<void> {
  if (!paths.length) return;
  // A photo's smaller copies go with it (removing a copy that was never made is harmless).
  const all = paths.flatMap((p) =>
    /\.jpe?g$/i.test(p) ? [p, ...PHOTO_WIDTHS.map((w) => photoVariantPath(p, w))] : [p],
  );
  for (const p of all) links.delete(p);
  const { error } = await createSupabaseAdminClient().storage.from(storageBucket()).remove(all);
  if (error) console.error("Removing stored files failed:", error.message);
}
