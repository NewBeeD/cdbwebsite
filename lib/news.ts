/**
 * News and updates (plan, section 8), pure and unit-tested: the list's filters in the URL
 * (?village=&project=&page=), short previews of a post, Facebook video addresses and their
 * tap-to-load player, and the email / WhatsApp sign-up with its consent words.
 * The database checks the same video addresses and sign-up shapes (*_news migration).
 */

import { normaliseEmail } from "./auth/forms";
import { csvCell } from "./every-dollar";
import { VILLAGE_LABELS, type Village } from "./places";
import { plainText } from "./rich-text";

export const NEWS_PATH = "/news";
/** Where the confirm and stop links in a sign-up email go. */
export const SUBSCRIPTION_PATH = "/news/subscription";

/** Posts on one page of the list: small enough for a weak signal. */
export const NEWS_PAGE_SIZE = 10;

export function newsPostPath(slug: string): string {
  return `${NEWS_PATH}/${encodeURIComponent(slug)}`;
}

// ---------------------------------------------------------------------------
// Filters
// ---------------------------------------------------------------------------

/** `project` is a project's slug. `page` counts from 1. */
export type NewsFilters = { village?: Village; project?: string; page?: number };

type SearchParams = Record<string, string | string[] | undefined>;

const FILTER_VILLAGES: readonly Village[] = ["colihaut", "dublanc", "bioche"];
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** Far more pages than there will ever be; stops silly offsets. */
const MAX_PAGE = 500;

function first(v: string | string[] | undefined): string | undefined {
  const s = Array.isArray(v) ? v[0] : v;
  return s?.trim().toLowerCase() || undefined;
}

/** Filters from the address bar. Anything unknown is ignored, so an old link still opens. */
export function parseNewsFilters(params: SearchParams): NewsFilters {
  const f: NewsFilters = {};
  const village = first(params.village);
  if (village && (FILTER_VILLAGES as readonly string[]).includes(village)) {
    f.village = village as Village;
  }
  const project = first(params.project);
  if (project && project.length <= 80 && SLUG.test(project)) f.project = project;
  const page = first(params.page);
  if (page && /^\d{1,3}$/.test(page)) {
    const n = Number(page);
    if (n > 1 && n <= MAX_PAGE) f.page = n;
  }
  return f;
}

/** A list link with these filters, always in the same order (page 1 has no ?page). */
export function newsHref(f: NewsFilters): string {
  const q = new URLSearchParams();
  if (f.village) q.set("village", f.village);
  if (f.project) q.set("project", f.project);
  if (f.page && f.page > 1) q.set("page", String(f.page));
  const s = q.toString();
  return s ? `${NEWS_PATH}?${s}` : NEWS_PATH;
}

/** The same filters with one changed; changing a filter goes back to page 1. */
export function withNewsFilter(
  f: NewsFilters,
  key: "village" | "project",
  value: string | undefined,
): NewsFilters {
  const next: NewsFilters = { ...f };
  delete next.page;
  if (value === undefined) delete next[key];
  else if (key === "village") next.village = value as Village;
  else next.project = value;
  return next;
}

export function hasNewsFilters(f: NewsFilters): boolean {
  return Boolean(f.village || f.project);
}

/** Pages needed for `total` posts (at least one, so an empty list still has page 1). */
export function pageCount(total: number, size = NEWS_PAGE_SIZE): number {
  return Math.max(1, Math.ceil(total / size));
}

/** "in Bioche", "in Dublanc (including Syndicate)". */
export function villagePhrase(v: Village): string {
  return v === "dublanc" ? "in Dublanc (including Syndicate)" : `in ${VILLAGE_LABELS[v]}`;
}

// ---------------------------------------------------------------------------
// Previews
// ---------------------------------------------------------------------------

/**
 * A post's words without marks, cut at a word to about `max` characters, for the list,
 * link previews and share text. Never cuts mid-word; adds "…" only when it cut.
 */
export function postExcerpt(body: string, max = 200): string {
  const text = plainText(body);
  if (text.length <= max) return text;
  const cut = text.slice(0, max + 1);
  const space = cut.lastIndexOf(" ");
  const base = (space > max * 0.6 ? cut.slice(0, space) : text.slice(0, max)).replace(
    /[\s.,;:!?–—-]+$/,
    "",
  );
  return `${base}…`;
}

// ---------------------------------------------------------------------------
// Facebook videos
// ---------------------------------------------------------------------------

export const VIDEO_URL_MAX = 500;

/** Facebook hosts people copy video links from; all are stored as www.facebook.com. */
const FACEBOOK_HOSTS = new Set([
  "facebook.com",
  "www.facebook.com",
  "m.facebook.com",
  "web.facebook.com",
]);

/** Paths Facebook uses for a single video or reel. */
const VIDEO_PATHS = [
  /^\/[^/]+\/videos\/(?:[^/]+\/)?\d+\/?$/, // /PageName/videos/123 or /PageName/videos/title/123
  /^\/watch\/?$/, // /watch/?v=123
  /^\/reel\/\d+\/?$/, // /reel/123
  /^\/share\/[vr]\/[A-Za-z0-9_-]+\/?$/, // /share/v/AbC123 (the "Share > Copy link" form)
  /^\/video\.php$/, // /video.php?v=123
];

export type VideoParse = { ok: true; url: string } | { ok: false; error: string };

/**
 * A Facebook video address from what an editor pasted: https only, a Facebook host, the
 * path of one video. Tracking bits are dropped; only `v` (the video number) is kept.
 */
export function parseVideoUrl(raw: string): VideoParse {
  const value = raw.trim();
  const help = "Paste the video's link from Facebook (Share, then Copy link).";
  if (value.length > VIDEO_URL_MAX) return { ok: false, error: "That link is too long. " + help };
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return { ok: false, error: help };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return { ok: false, error: help };
  const host = url.hostname.toLowerCase();

  if (host === "fb.watch") {
    if (!/^\/[A-Za-z0-9_-]+\/?$/.test(url.pathname)) return { ok: false, error: help };
    return { ok: true, url: `https://fb.watch${url.pathname}` };
  }
  if (!FACEBOOK_HOSTS.has(host)) {
    return { ok: false, error: "Only Facebook videos can be shown here. " + help };
  }
  const path = url.pathname;
  if (!VIDEO_PATHS.some((re) => re.test(path))) {
    return { ok: false, error: "That is a Facebook link, but not to one video. " + help };
  }
  const v = url.searchParams.get("v");
  const needsV = path.startsWith("/watch") || path === "/video.php";
  if (needsV && !(v && /^\d+$/.test(v))) return { ok: false, error: help };
  const clean = new URL(`https://www.facebook.com${path}`);
  if (needsV) clean.searchParams.set("v", v!);
  return { ok: true, url: clean.toString() };
}

/**
 * Facebook's video player for a stored address. Loaded only after a tap
 * (components/news/FacebookVideo.tsx); its origin is allowed in the CSP's frame-src.
 */
export function facebookEmbedUrl(videoUrl: string): string {
  const q = new URLSearchParams({ href: videoUrl, show_text: "false", width: "560" });
  return `https://www.facebook.com/plugins/video.php?${q.toString()}`;
}

/** The origin the player comes from, for the Content Security Policy. */
export const FACEBOOK_FRAME_ORIGIN = "https://www.facebook.com";

// ---------------------------------------------------------------------------
// Email / WhatsApp sign-up
// ---------------------------------------------------------------------------

export const SIGNUP_CHANNELS = ["email", "whatsapp"] as const;
export type SignupChannel = (typeof SIGNUP_CHANNELS)[number];

export const SIGNUP_CHANNEL_LABELS: Record<SignupChannel, string> = {
  email: "Email",
  whatsapp: "WhatsApp",
};

export const SIGNUP_LIMITS = { name: 100, email: 254, phone: 40 } as const;

/**
 * The exact words a person ticks to agree, stored with their sign-up (the consent record).
 * Change them only with a new version: old sign-ups keep the words they agreed to.
 */
export const SIGNUP_CONSENT_TEXT: Record<SignupChannel, string> = {
  email:
    "Yes, send me news from Danphil Daniel by email, about once every week or two. I can stop at any time with the link in every email. My address is never sold or shared.",
  whatsapp:
    "Yes, send me news from Danphil Daniel on WhatsApp, about once every week or two. I can stop at any time by replying STOP. My number is never sold or shared.",
};

/** Dominica's area code: a 7-digit local number becomes +1 767 …. */
const DOMINICA = "1767";

/**
 * A WhatsApp number as + and digits (E.164), so one person is one sign-up however they
 * typed it: "767 555 0100", "(767) 555-0100", "+1 767 555 0100", "00 44 7700 900123".
 * A 7-digit number is taken to be in Dominica. Null when it can't be a phone number.
 */
export function normaliseWhatsApp(raw: string): string | null {
  const v = raw.trim().replace(/\s+/g, " ");
  if (!v || v.length > SIGNUP_LIMITS.phone) return null;
  if (!/^(\+|00)?[\d\s().-]+$/.test(v)) return null;
  let digits = v.replace(/\D/g, "");
  const international = v.startsWith("+") || v.startsWith("00");
  if (v.startsWith("00")) digits = digits.slice(2);
  if (!international) {
    if (digits.length === 7) digits = DOMINICA + digits;
    else if (digits.length === 10)
      digits = "1" + digits; // North American: 767 555 0100
    else if (!(digits.length === 11 && digits.startsWith("1"))) return null;
  }
  if (!/^[1-9]\d{6,14}$/.test(digits)) return null;
  return `+${digits}`;
}

/** "+17675550100" as "+1 767 555 0100" for the admin list; others stay as stored. */
export function formatWhatsApp(e164: string): string {
  const m = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(e164);
  return m ? `+1 ${m[1]} ${m[2]} ${m[3]}` : e164;
}

export type SignupInput = {
  channel: SignupChannel;
  /** A lower-case email, or a WhatsApp number in E.164. */
  contact: string;
  name: string | null;
  village: Village | null;
  consentText: string;
};

export type SignupField = "channel" | "email" | "phone" | "name" | "village" | "consent";
export type SignupValues = Partial<Record<SignupField, string>>;
export type SignupParse =
  | { ok: true; value: SignupInput }
  | { ok: false; errors: Partial<Record<SignupField, string>>; values: SignupValues };

function field(form: FormData, name: string): string {
  const v = form.get(name);
  return typeof v === "string" ? v : "";
}

export function isSignupChannel(value: unknown): value is SignupChannel {
  return typeof value === "string" && (SIGNUP_CHANNELS as readonly string[]).includes(value);
}

/**
 * The sign-up form: email or WhatsApp, the matching address or number, an optional name
 * and village, and the consent tick (required: no tick, no sign-up).
 */
export function parseSignup(form: FormData): SignupParse {
  const values: SignupValues = {
    channel: field(form, "channel"),
    email: field(form, "email"),
    phone: field(form, "phone"),
    name: field(form, "name"),
    village: field(form, "village"),
    consent: field(form, "consent"),
  };
  const errors: Partial<Record<SignupField, string>> = {};

  const channel = isSignupChannel(values.channel) ? values.channel : null;
  if (!channel) errors.channel = "Choose email or WhatsApp.";

  let contact: string | null = null;
  if (channel === "email") {
    const raw = (values.email ?? "").trim();
    contact = normaliseEmail(raw);
    if (!raw) errors.email = "Type your email address.";
    else if (!contact) errors.email = "Check the email address, like name@example.com.";
  } else if (channel === "whatsapp") {
    const raw = (values.phone ?? "").trim();
    contact = normaliseWhatsApp(raw);
    if (!raw) errors.phone = "Type your WhatsApp number.";
    else if (!contact) {
      errors.phone = "Check the number, like 767 555 0100 (or +44 7700 900123 from abroad).";
    }
  }

  const name = (values.name ?? "").trim().replace(/\s+/g, " ") || null;
  if (name && name.length > SIGNUP_LIMITS.name) {
    errors.name = `Use ${SIGNUP_LIMITS.name} characters or fewer.`;
  }

  const rawVillage = values.village ?? "";
  const village = (FILTER_VILLAGES as readonly string[]).includes(rawVillage)
    ? (rawVillage as Village)
    : null;
  if (rawVillage && !village) errors.village = "Choose a village from the list.";

  if (values.consent !== "yes") {
    errors.consent = "Tick the box to say yes. We only send news to people who asked for it.";
  }

  if (Object.keys(errors).length > 0 || !channel || !contact) {
    return { ok: false, errors, values };
  }
  return {
    ok: true,
    value: { channel, contact, name, village, consentText: SIGNUP_CONSENT_TEXT[channel] },
  };
}

/** How many sign-ups one sender (and everyone together) may make. */
export const SIGNUP_RATE_LIMITS = {
  perSender10Min: 3,
  perSenderDay: 10,
  everyoneHour: 60,
} as const;

/** A secret for the confirm and stop links: from `crypto.getRandomValues`, URL-safe. */
export const TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,64}$/;

export function isToken(value: unknown): value is string {
  return typeof value === "string" && TOKEN_PATTERN.test(value);
}

/** The confirmation email for an email sign-up: plain text, both links in it. */
export function confirmationEmail(links: { confirm: string; stop: string }): {
  subject: string;
  text: string;
} {
  return {
    subject: "Please confirm: news from Danphil Daniel",
    text: [
      "Someone (we hope you) asked for news from Danphil Daniel by email.",
      "",
      "To say yes, open this link and press the button:",
      links.confirm,
      "",
      "If it wasn't you, do nothing: you won't get any more emails.",
      "",
      "To stop at any time, use this link (it is in every email too):",
      links.stop,
      "",
      "Your address is never sold or shared.",
    ].join("\n"),
  };
}

/**
 * The send list as CSV, for the admin's mail tool or WhatsApp broadcast list: confirmed
 * sign-ups only, never stopped ones. Numbers start with + (a leading apostrophe keeps a
 * spreadsheet from reading them as a sum).
 */
export function sendListCsv(
  channel: SignupChannel,
  rows: readonly {
    contact: string;
    name: string | null;
    village: Village | null;
    confirmedAt: Date | null;
  }[],
): string {
  const lines = [
    [channel === "email" ? "email" : "whatsapp", "name", "village", "confirmed"].join(","),
  ];
  for (const r of rows) {
    lines.push(
      [
        csvCell(r.contact),
        csvCell(r.name),
        csvCell(r.village ? VILLAGE_LABELS[r.village] : null),
        csvCell(r.confirmedAt ? r.confirmedAt.toISOString().slice(0, 10) : null),
      ].join(","),
    );
  }
  return `${lines.join("\r\n")}\r\n`;
}

/** The general stop link to put in every news email and message. */
export const STOP_PATH = `${SUBSCRIPTION_PATH}?do=stop`;

/** "Stop the news" by typing an email address or WhatsApp number: which list it is on. */
export function parseStopContact(raw: string): { channel: SignupChannel; contact: string } | null {
  const value = raw.trim();
  if (value.includes("@")) {
    const email = normaliseEmail(value);
    return email ? { channel: "email", contact: email } : null;
  }
  const phone = normaliseWhatsApp(value);
  return phone ? { channel: "whatsapp", contact: phone } : null;
}
