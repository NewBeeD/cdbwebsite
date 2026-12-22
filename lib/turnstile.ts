/**
 * Cloudflare Turnstile: a free, light bot check for public forms, optional. It is on only
 * when both keys are set. Off, the forms still have the honeypot and the rate limit. On,
 * the form needs JavaScript (Cloudflare's script), so keep it off unless spam gets through.
 */

type Env = Record<string, string | undefined>;

export type TurnstileConfig =
  { enabled: false } | { enabled: true; siteKey: string; secret: string };

/** The field name Turnstile's widget adds to the form. */
export const TURNSTILE_FIELD = "cf-turnstile-response";

export const TURNSTILE_SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js";

export function turnstileConfig(env: Env = process.env): TurnstileConfig {
  const siteKey = env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? "";
  const secret = env.TURNSTILE_SECRET_KEY?.trim() ?? "";
  return siteKey && secret ? { enabled: true, siteKey, secret } : { enabled: false };
}

/** Ask Cloudflare whether the token from the form is good. Fails closed on any problem. */
export async function verifyTurnstile(
  secret: string,
  token: unknown,
  ip: string | null,
  fetcher: typeof fetch = fetch,
): Promise<boolean> {
  if (typeof token !== "string" || token === "" || token.length > 2048) return false;
  const body = new URLSearchParams({ secret, response: token });
  if (ip && ip !== "unknown") body.set("remoteip", ip);
  try {
    const res = await fetcher("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: unknown };
    return data.success === true;
  } catch {
    return false;
  }
}
