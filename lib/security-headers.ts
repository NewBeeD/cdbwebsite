/**
 * Security headers for every response (set in next.config.ts, so they are baked in at
 * build time: the NEXT_PUBLIC_ values must be set when building, as they already must be).
 *
 * Why the script policy allows 'unsafe-inline': the public pages use Partial Prerendering
 * (Cache Components), and a nonce-based policy would force every page to render per
 * request (see node_modules/next/dist/docs/app/guides/content-security-policy.md). Next's
 * own inline bootstrap scripts and the big-text boot script need inline scripts. The
 * policy still blocks scripts from any other site, plugins, <base> hijacks, forms posting
 * elsewhere and framing of the site (clickjacking on the admin screens).
 */

type Env = Record<string, string | undefined>;

/** The origin of a URL ("https://x.supabase.co"), or null if it isn't a URL. */
export function originOf(url: string | undefined): string | null {
  if (!url?.trim()) return null;
  try {
    const { protocol, origin } = new URL(url.trim());
    return protocol === "https:" || protocol === "http:" ? origin : null;
  } catch {
    return null;
  }
}

/** Cloudflare Turnstile's script and widget frame (lib/turnstile.ts), when it is on. */
const TURNSTILE_ORIGIN = "https://challenges.cloudflare.com";

/**
 * Facebook's video player, framed on a news post only after "Play the video" is pressed
 * (components/news/FacebookVideo.tsx). Same value as FACEBOOK_FRAME_ORIGIN in lib/news.ts.
 */
const FACEBOOK_ORIGIN = "https://www.facebook.com";

export function contentSecurityPolicy(env: Env = process.env): string {
  const dev = env.NODE_ENV === "development";
  const supabase = originOf(env.NEXT_PUBLIC_SUPABASE_URL);
  const analytics = originOf(env.NEXT_PUBLIC_ANALYTICS_SCRIPT_URL);
  const turnstile = env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ? TURNSTILE_ORIGIN : null;
  const httpsSite = originOf(env.NEXT_PUBLIC_SITE_URL)?.startsWith("https:") ?? false;
  const list = (...items: (string | null | false)[]) => items.filter(Boolean).join(" ");

  const directives = [
    "default-src 'self'",
    `script-src ${list("'self'", "'unsafe-inline'", dev && "'unsafe-eval'", analytics, turnstile)}`,
    "style-src 'self' 'unsafe-inline'",
    // Public photos: /files/<id> redirects to a short-lived signed Supabase Storage link.
    `img-src ${list("'self'", "data:", "blob:", supabase)}`,
    "font-src 'self'",
    `connect-src ${list("'self'", supabase, analytics, turnstile, dev && "ws:")}`,
    `frame-src ${list(turnstile, FACEBOOK_ORIGIN)}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    httpsSite && "upgrade-insecure-requests",
  ];
  return directives.filter(Boolean).join("; ");
}

export function securityHeaders(env: Env = process.env): { key: string; value: string }[] {
  const httpsSite = originOf(env.NEXT_PUBLIC_SITE_URL)?.startsWith("https:") ?? false;
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(env) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
    },
    // Only once the site is on HTTPS (Render custom domain): never on localhost.
    ...(httpsSite
      ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]
      : []),
  ];
}
