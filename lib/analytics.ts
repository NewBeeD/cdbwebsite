/**
 * Privacy-friendly analytics (Plausible or Umami): no cookies, no ad trackers, no personal
 * data. Off unless the provider and its script are set; read at build time (NEXT_PUBLIC_*).
 * Only public pages load it (app/(site)/layout.tsx): never the admin or /emergency.
 * The script's origin is allowed by the CSP (lib/security-headers.ts).
 *
 *   NEXT_PUBLIC_ANALYTICS_PROVIDER    plausible | umami
 *   NEXT_PUBLIC_ANALYTICS_SCRIPT_URL  https://plausible.io/js/script.js, or your Umami's /script.js
 *   NEXT_PUBLIC_ANALYTICS_DOMAIN      Plausible: the site's domain (defaults to NEXT_PUBLIC_SITE_URL's)
 *   NEXT_PUBLIC_ANALYTICS_WEBSITE_ID  Umami: the website id
 */

type Env = Record<string, string | undefined>;

export type AnalyticsScript = { src: string; attributes: Record<string, string> };

function httpsUrl(raw: string | undefined): string | null {
  if (!raw?.trim()) return null;
  try {
    const url = new URL(raw.trim());
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

function hostOf(raw: string | undefined): string | null {
  try {
    return raw?.trim() ? new URL(raw.trim()).hostname : null;
  } catch {
    return null;
  }
}

/** The analytics <script> to add, or null when analytics is off or set up wrongly. */
export function analyticsScript(env: Env = process.env): AnalyticsScript | null {
  const provider = env.NEXT_PUBLIC_ANALYTICS_PROVIDER?.trim().toLowerCase();
  const src = httpsUrl(env.NEXT_PUBLIC_ANALYTICS_SCRIPT_URL);
  if (!provider || !src) return null;

  if (provider === "plausible") {
    const domain = env.NEXT_PUBLIC_ANALYTICS_DOMAIN?.trim() || hostOf(env.NEXT_PUBLIC_SITE_URL);
    if (!domain || domain === "localhost") return null;
    return { src, attributes: { "data-domain": domain } };
  }
  if (provider === "umami") {
    const id = env.NEXT_PUBLIC_ANALYTICS_WEBSITE_ID?.trim();
    if (!id) return null;
    const attributes: Record<string, string> = {
      "data-website-id": id,
      "data-do-not-track": "true",
    };
    const host = hostOf(env.NEXT_PUBLIC_SITE_URL);
    if (host && host !== "localhost") attributes["data-domains"] = host;
    return { src, attributes };
  }
  return null;
}
