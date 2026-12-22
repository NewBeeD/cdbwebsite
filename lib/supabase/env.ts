// Public Supabase settings. Safe for the browser: access is limited by RLS.
// Written out in full so Next.js can inline them into the client bundle.

export function supabaseUrl(): string {
  const value = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!value) throw new Error("NEXT_PUBLIC_SUPABASE_URL is not set.");
  return value;
}

export function supabaseKey(): string {
  const value = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!value) throw new Error("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is not set.");
  return value;
}

/** The public address of this site, for links in emails (invites, password resets). */
export function siteUrl(): string {
  const value = process.env.NEXT_PUBLIC_SITE_URL;
  if (!value) throw new Error("NEXT_PUBLIC_SITE_URL is not set.");
  return value.replace(/\/+$/, "");
}
