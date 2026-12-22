/**
 * Sending email (contact form notices to the admin). The provider isn't chosen yet, so
 * sending goes through a small interface: one HTTP provider (Resend) is built in, and
 * with nothing set up the message is only logged. A contact message is always saved in
 * the database first, so a missing or failing email never loses it.
 */

export type OutgoingEmail = {
  to: string;
  subject: string;
  text: string;
  /** Where "Reply" goes, e.g. the person who wrote in. */
  replyTo?: string | null;
};

export type EmailSender = {
  name: string;
  send(email: OutgoingEmail, from: string): Promise<void>;
};

export type EmailConfig =
  | { enabled: false; reason: string }
  | { enabled: true; provider: "resend"; apiKey: string; from: string; adminTo: string };

type Env = Record<string, string | undefined>;

/** Read the email settings. Anything missing turns sending off, with the reason. */
export function emailConfig(env: Env = process.env): EmailConfig {
  const provider = env.EMAIL_PROVIDER?.trim().toLowerCase() ?? "";
  const apiKey = env.EMAIL_API_KEY?.trim() ?? "";
  const from = env.EMAIL_FROM?.trim() ?? "";
  const adminTo = env.ADMIN_NOTIFY_EMAIL?.trim() ?? "";
  if (!provider) return { enabled: false, reason: "EMAIL_PROVIDER is not set" };
  if (provider !== "resend") {
    return { enabled: false, reason: `EMAIL_PROVIDER "${provider}" is not supported` };
  }
  if (!apiKey || !from || !adminTo) {
    return {
      enabled: false,
      reason: "EMAIL_API_KEY, EMAIL_FROM and ADMIN_NOTIFY_EMAIL are all needed",
    };
  }
  return { enabled: true, provider, apiKey, from, adminTo };
}

/** Resend's HTTP API (https://resend.com/docs/api-reference/emails/send-email). */
export function resendSender(apiKey: string, fetcher: typeof fetch = fetch): EmailSender {
  return {
    name: "resend",
    async send(email, from) {
      const res = await fetcher("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from,
          to: [email.to],
          subject: email.subject,
          text: email.text,
          ...(email.replyTo ? { reply_to: email.replyTo } : {}),
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error(`Resend refused the email: HTTP ${res.status}`);
    },
  };
}
