/**
 * The contact form's rules (plan, section 15), pure and unit-tested: what a message needs,
 * the "Question about a transaction?" reference, the spam trap and the rate limit.
 * The database checks the same limits (migration *_contact_messages).
 */

import { normaliseEmail } from "./auth/forms";
import { VILLAGE_LABELS, type Village } from "./places";
import { VILLAGES } from "./projects";

export const CONTACT_LIMITS = {
  name: 100,
  phone: 40,
  email: 254,
  message: 3000,
} as const;

/** The promise shown beside the form. */
export const REPLY_PROMISE = "We aim to reply within 3 days.";

/**
 * The hidden field that only bots fill in. Named like a real field so they take the bait;
 * people never see it (and screen readers skip it).
 */
export const HONEYPOT_FIELD = "website";

export type ContactInput = {
  name: string;
  phone: string | null;
  email: string | null;
  village: Village | null;
  message: string;
  transactionNumber: number | null;
};

/** What the person typed, sent back so a form with a mistake keeps their words. */
export type ContactValues = Partial<Record<keyof ContactInput, string>>;

export type ContactParse =
  | { ok: true; value: ContactInput }
  | { ok: false; errors: Partial<Record<keyof ContactInput, string>>; values: ContactValues };

function field(form: FormData, name: string): string {
  const v = form.get(name);
  return typeof v === "string" ? v : "";
}

/** Squash runs of spaces in one-line fields; keep line breaks in the message. */
function oneLine(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

/**
 * An entry number from "?ref=12", "12" or "#12". Only whole numbers from 1 up to a
 * sane size; anything else is no reference at all.
 */
export function parseTransactionRef(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const m = /^\s*#?\s*(\d{1,7})\s*$/.exec(value);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 1 ? n : null;
}

/** A phone or WhatsApp number: digits with the usual + ( ) - . and spaces, 7+ digits. */
export function normalisePhone(value: string): string | null {
  const v = oneLine(value);
  if (!v) return null;
  if (!/^[+\d][\d\s().-]*$/.test(v)) return null;
  const digits = v.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15 ? v : null;
}

export function isVillage(value: unknown): value is Village {
  return typeof value === "string" && (VILLAGES as readonly string[]).includes(value);
}

export function parseContactForm(form: FormData): ContactParse {
  const values: ContactValues = {
    name: field(form, "name"),
    phone: field(form, "phone"),
    email: field(form, "email"),
    village: field(form, "village"),
    message: field(form, "message"),
    transactionNumber: field(form, "transactionNumber"),
  };
  const errors: Partial<Record<keyof ContactInput, string>> = {};

  const name = oneLine(values.name ?? "");
  if (!name) errors.name = "Tell us your name, so we know who to answer.";
  else if (name.length > CONTACT_LIMITS.name) {
    errors.name = `Use ${CONTACT_LIMITS.name} characters or fewer.`;
  }

  const rawPhone = oneLine(values.phone ?? "");
  const phone = rawPhone ? normalisePhone(rawPhone) : null;
  if (rawPhone && !phone) errors.phone = "Check the number: digits only, like 767 555 0100.";

  const rawEmail = (values.email ?? "").trim();
  const email = rawEmail ? normaliseEmail(rawEmail) : null;
  if (rawEmail && !email) errors.email = "Check the email address, like name@example.com.";

  if (!rawPhone && !rawEmail) {
    errors.phone = "Give a phone or WhatsApp number (or an email below), so we can reply.";
  }

  const rawVillage = values.village ?? "";
  const village = isVillage(rawVillage) ? rawVillage : null;
  if (rawVillage && !village) errors.village = "Choose a village from the list.";

  const message = (values.message ?? "").trim().replace(/\r\n?/g, "\n");
  if (!message) errors.message = "Write your message.";
  else if (message.length > CONTACT_LIMITS.message) {
    errors.message = `Keep it under ${CONTACT_LIMITS.message} characters (it is ${message.length} now).`;
  }

  const rawRef = (values.transactionNumber ?? "").trim();
  const transactionNumber = rawRef ? parseTransactionRef(rawRef) : null;
  if (rawRef && !transactionNumber) {
    errors.transactionNumber = "An entry number is a whole number, like 12. Or leave it empty.";
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors, values };
  return { ok: true, value: { name, phone, email, village, message, transactionNumber } };
}

/** True when the hidden trap field was filled in: a bot, not a person. */
export function isHoneypotTripped(form: FormData): boolean {
  return field(form, HONEYPOT_FIELD).trim() !== "";
}

/**
 * How many messages one sender (and everyone together) may send. Generous for people,
 * tight enough that a script can't flood the inbox or the database.
 */
export const RATE_LIMITS = {
  perSender10Min: 3,
  perSenderDay: 10,
  everyoneHour: 60,
} as const;

export type RecentCounts = { sender10Min: number; senderDay: number; everyoneHour: number };

export type RateVerdict = "ok" | "slow-down" | "busy";

/** Whether one more message may be saved, given what has come in recently. */
export function rateVerdict(
  counts: RecentCounts,
  limits: { perSender10Min: number; perSenderDay: number; everyoneHour: number } = RATE_LIMITS,
): RateVerdict {
  if (counts.everyoneHour >= limits.everyoneHour) return "busy";
  if (counts.sender10Min >= limits.perSender10Min || counts.senderDay >= limits.perSenderDay) {
    return "slow-down";
  }
  return "ok";
}

/**
 * The visitor's IP address from the proxy headers (Render puts the client first in
 * X-Forwarded-For). Used only to make the rate-limit hash; never stored.
 */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip")?.trim() || "unknown";
}

/** The admin's email: plain text, everything they need to answer. */
export function notificationEmail(
  msg: ContactInput,
  links: { everyDollar: string },
): { subject: string; text: string } {
  const villageName = msg.village ? VILLAGE_LABELS[msg.village] : null;
  const lines = [
    `New message from the website contact form.`,
    ``,
    `Name: ${msg.name}`,
    `Phone / WhatsApp: ${msg.phone ?? "not given"}`,
    `Email: ${msg.email ?? "not given"}`,
    `Village: ${villageName ?? "not given"}`,
    ...(msg.transactionNumber
      ? [`About money entry: #${msg.transactionNumber} (${links.everyDollar})`]
      : []),
    ``,
    msg.message,
    ``,
    `---`,
    REPLY_PROMISE,
  ];
  const about = msg.transactionNumber ? ` about entry #${msg.transactionNumber}` : "";
  return { subject: `Website message from ${msg.name}${about}`, text: lines.join("\n") };
}
