import "server-only";
import { getDb } from "./db";
import { createSupabaseAdminClient } from "./supabase/admin";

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
export const SIGNED_URL_SECONDS = 60 * 10;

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
  const { data, error } = await createSupabaseAdminClient()
    .storage.from(storageBucket())
    .createSignedUrl(storagePath, SIGNED_URL_SECONDS);
  if (error || !data) throw error ?? new Error("No signed URL returned");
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
export async function uploadFile(path: string, data: Buffer, contentType: string): Promise<void> {
  const blob = new Blob([new Uint8Array(data)], { type: contentType });
  const { error } = await createSupabaseAdminClient()
    .storage.from(storageBucket())
    .upload(path, blob, { contentType, upsert: false, cacheControl: "0" });
  if (error) throw error;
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
  const { error } = await createSupabaseAdminClient()
    .storage.from(storageBucket())
    .remove([...paths]);
  if (error) console.error("Removing stored files failed:", error.message);
}
