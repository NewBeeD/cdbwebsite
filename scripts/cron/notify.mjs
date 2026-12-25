// Email for the scheduled jobs (plain Node, no packages): the same settings as
// lib/email.ts (EMAIL_PROVIDER=resend, EMAIL_API_KEY, EMAIL_FROM, ADMIN_NOTIFY_EMAIL).
// With email off, the message is only printed; Render keeps the job's logs.
import { pathToFileURL } from "node:url";

/** @param {Record<string, string | undefined>} env */
export function cronEmailConfig(env = process.env) {
  const provider = env.EMAIL_PROVIDER?.trim().toLowerCase() ?? "";
  const apiKey = env.EMAIL_API_KEY?.trim() ?? "";
  const from = env.EMAIL_FROM?.trim() ?? "";
  const to = env.ADMIN_NOTIFY_EMAIL?.trim() ?? "";
  if (provider !== "resend" || !apiKey || !from || !to) return null;
  return { apiKey, from, to };
}

/**
 * Send one email to the admin, or print it if email is off.
 * @param {{ subject: string, text: string }} message
 * @param {{ env?: Record<string, string | undefined>, fetcher?: typeof fetch }} [options]
 * @returns {Promise<boolean>} true if it was emailed
 */
export async function notifyAdmin(message, { env = process.env, fetcher = fetch } = {}) {
  const config = cronEmailConfig(env);
  console.log(`[notice] ${message.subject}\n${message.text}`);
  if (!config) {
    console.log(
      "(Email is off: set EMAIL_PROVIDER, EMAIL_API_KEY, EMAIL_FROM, ADMIN_NOTIFY_EMAIL.)",
    );
    return false;
  }
  const res = await fetcher("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: config.from,
      to: [config.to],
      subject: message.subject,
      text: message.text,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Resend refused the email: HTTP ${res.status}`);
  return true;
}

/**
 * The site's base URL without a trailing slash, or null.
 * @param {Record<string, string | undefined>} [env]
 */
export function baseUrl(env = process.env) {
  const raw = env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" || url.protocol === "http:" ? url.origin : null;
  } catch {
    return null;
  }
}

/** True when the file is the script being run (so tests can import it without side effects). */
export function isMain(metaUrl) {
  return Boolean(process.argv[1]) && metaUrl === pathToFileURL(process.argv[1]).href;
}
