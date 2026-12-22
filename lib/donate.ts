/**
 * The Donate page's rules (pure, unit-tested): what a gift can be for, kept in the URL
 * (/donate?for=campaign or /donate?for=<project slug>) so a project can share its own
 * Donate link; which account it goes to; and the reference to write on a transfer.
 * Fund gifts come later, once the Fund is set up in law with its own account.
 */

import type { DbProjectStatus } from "./places";

export const DONATE_PATH = "/donate";

/** Projects you can give to: still being prepared or under way, and not the Fund's. */
export const GIVING_STATUSES: readonly DbProjectStatus[] = [
  "seeking_funds",
  "in_progress",
  "planning",
];

export type GivingProject = { slug: string; name: string; status: DbProjectStatus };

export type DonateChoice = { kind: "campaign" } | { kind: "project"; project: GivingProject };

/** "?for=" in the URL. Unknown or missing: the campaign (the default choice). */
export function parseDonateChoice(
  value: string | string[] | undefined,
  projects: readonly GivingProject[],
): DonateChoice {
  const v = Array.isArray(value) ? value[0] : value;
  const project = v && v !== "campaign" ? projects.find((p) => p.slug === v) : undefined;
  return project ? { kind: "project", project } : { kind: "campaign" };
}

export function donateHref(choice: "campaign" | string): string {
  return choice === "campaign" ? DONATE_PATH : `${DONATE_PATH}?for=${encodeURIComponent(choice)}`;
}

/**
 * The reference to write on a bank transfer, so the treasurer knows what the gift is for:
 * "CAMPAIGN", or "PROJECT " plus the project's slug in capitals, cut at a word to fit the
 * 18 characters most banks allow.
 */
export function transferReference(choice: DonateChoice): string {
  if (choice.kind === "campaign") return "CAMPAIGN";
  const max = 18 - "PROJECT ".length;
  const words = choice.project.slug.toUpperCase().split("-").filter(Boolean);
  let code = "";
  for (const w of words) {
    const next = code ? `${code}-${w}` : w;
    if (next.length > max) break;
    code = next;
  }
  return `PROJECT ${code || words[0]?.slice(0, max) || "GIFT"}`;
}

/** Which books (and so which bank account) a gift lands in. */
export function bucketFor(choice: DonateChoice): "campaign" | "restricted" {
  return choice.kind === "campaign" ? "campaign" : "restricted";
}

export type BankAccount = {
  bank: string;
  accountName: string;
  accountNumber: string;
  /** For gifts from abroad. */
  swift: string;
};

/**
 * TODO-CONFIRM: the real account details, from the treasurer. Each set of books has its
 * own account (plan, section 5). These placeholders show on the page as "to do" until
 * then, so nobody sends money to a made-up account.
 */
export const BANK_ACCOUNTS: Record<"campaign" | "restricted", BankAccount | null> = {
  campaign: null,
  restricted: null,
};

/** Online gifts: at least EC$5 (below that, fees eat the gift), at most EC$50,000 at once. */
export const ONLINE_GIFT_LIMITS = { minCents: 500, maxCents: 5_000_000 } as const;

/** "50", "50.5", "1,250.00" or "EC$50" as EC$ cents; anything else is null. */
export function parseGiftAmount(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const v = value
    .trim()
    .replace(/^EC\$\s*/i, "")
    .replace(/^\$\s*/, "");
  if (!/^(\d{1,3}(,\d{3})+|\d+)(\.\d{1,2})?$/.test(v)) return null;
  const [whole, part = ""] = v.replace(/,/g, "").split(".");
  const cents = Number(whole) * 100 + Number(part.padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}
