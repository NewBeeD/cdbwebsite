/**
 * The rules for a new money entry, as typed into the admin form or a spreadsheet row.
 * Pure and unit-tested; the database checks the same things again (prisma/migrations
 * *_money_rules), so this is about clear messages, not the last line of defence.
 *
 * Amounts are typed in dollars ("1,250.50") and stored as integer cents. A foreign amount
 * is converted to EC$ at the rate typed (the US$ is pegged at 2.70).
 */
import { EC_PER_USD } from "./money";

export const BUCKETS = ["campaign", "fund", "restricted"] as const;
export type Bucket = (typeof BUCKETS)[number];

export const BUCKET_LABELS: Record<Bucket, string> = {
  campaign: "Campaign",
  fund: "Constituency Development Fund",
  restricted: "Restricted (for one project)",
};

export const DIRECTIONS = ["in", "out"] as const;
export type Direction = (typeof DIRECTIONS)[number];

export const METHODS = ["cash", "bank_transfer", "online", "cheque", "in_kind"] as const;
export type Method = (typeof METHODS)[number];

export const METHOD_LABELS: Record<Method, string> = {
  cash: "Cash",
  bank_transfer: "Bank transfer",
  online: "Online payment",
  cheque: "Cheque",
  in_kind: "In-kind gift (goods or time, estimated value)",
};

export const CATEGORIES = [
  "materials",
  "labour",
  "transport",
  "equipment",
  "events",
  "admin",
  "fees",
  "other",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  materials: "Materials",
  labour: "Labour",
  transport: "Transport",
  equipment: "Equipment",
  events: "Events",
  admin: "Running costs (admin)",
  fees: "Bank and payment fees",
  other: "Other",
};

export const PAYEE_KINDS = ["business", "organisation", "workers", "individual"] as const;
export type PayeeKind = (typeof PAYEE_KINDS)[number];

export const PAYEE_LABELS: Record<PayeeKind, string> = {
  business: "A business (named in public)",
  organisation: "An organisation or group (named in public)",
  workers: "Workers paid for labour (counted, never named)",
  individual: "One person (name kept private)",
};

export const CURRENCIES = ["XCD", "USD", "GBP", "CAD", "EUR"] as const;
export type Currency = (typeof CURRENCIES)[number];

export const CURRENCY_LABELS: Record<Currency, string> = {
  XCD: "EC$ (Eastern Caribbean dollar)",
  USD: "US$ (US dollar)",
  GBP: "£ (British pound)",
  CAD: "CA$ (Canadian dollar)",
  EUR: "€ (Euro)",
};

/** A rate to start from. Only the US$ is fixed (the peg); the others change daily. */
export const DEFAULT_RATES: Partial<Record<Currency, string>> = { USD: String(EC_PER_USD) };

export const DONOR_LOCATIONS = ["local", "diaspora"] as const;
export type DonorLocation = (typeof DONOR_LOCATIONS)[number];

export const VILLAGES = ["colihaut", "dublanc", "bioche"] as const;
export type VillageValue = (typeof VILLAGES)[number];

/** Largest single entry: EC$10 million (the column holds about EC$21 million). */
export const MAX_CENTS = 1_000_000_000;
export const DESCRIPTION_MAX = 300;
export const NAME_MAX = 120;

// ---------------------------------------------------------------------------
// Numbers
// ---------------------------------------------------------------------------

/**
 * "1,250.50" or "EC$ 1250.5" -> 125050 cents. Up to two decimal places, never negative
 * unless `allowNegative`. Returns null when it isn't a plain amount.
 */
export function parseAmount(raw: string, opts: { allowNegative?: boolean } = {}): number | null {
  let s = raw
    .trim()
    .replace(/^(ec|us|ca)?\$\s*/i, "")
    .replace(/[\s,]/g, "");
  s = s.replace(/^[£€]/, "");
  let sign = 1;
  if (/^[-\u2212]/.test(s)) {
    if (!opts.allowNegative) return null;
    sign = -1;
    s = s.slice(1);
  }
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(s);
  if (!m) return null;
  const cents = Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
  if (!Number.isSafeInteger(cents)) return null;
  return sign * cents;
}

/** A rate like "2.70" or "3.4512" as an exact string with at most 6 decimals, or null. */
export function parseRate(raw: string): string | null {
  const s = raw.trim();
  const m = /^(\d{1,5})(?:\.(\d{1,6}))?$/.exec(s);
  if (!m) return null;
  const normalised = m[2] ? `${Number(m[1])}.${m[2]}` : String(Number(m[1]));
  return Number(normalised) > 0 ? normalised : null;
}

const MICRO = BigInt(1_000_000);
const HALF_MICRO = BigInt(500_000);

/** Original minor units x rate, rounded half away from zero, computed exactly. */
export function convertToEcCents(originalMinor: number, rate: string): number {
  const [whole, frac = ""] = rate.split(".");
  const micro = BigInt(whole) * MICRO + BigInt(frac.padEnd(6, "0"));
  const product = BigInt(Math.abs(originalMinor)) * micro;
  const rounded = (product + HALF_MICRO) / MICRO;
  return Math.sign(originalMinor) * Number(rounded);
}

/** "1250.5" style value for an input box, from cents. */
export function centsToInput(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A real calendar day "YYYY-MM-DD", or null. */
export function parseDay(raw: string): string | null {
  const s = raw.trim();
  const m = ISO_DAY.exec(s);
  if (!m) return null;
  const d = new Date(`${s}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) return null;
  return s;
}

/** Today's date in Dominica, "YYYY-MM-DD". */
export function dominicaToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Dominica" }).format(now);
}

// ---------------------------------------------------------------------------
// One entry
// ---------------------------------------------------------------------------

export type DonorChoice =
  | { kind: "none" }
  | { kind: "existing"; id: string }
  | {
      kind: "new";
      name: string;
      location: DonorLocation;
      country: string;
      village: VillageValue | null;
      contact: string | null;
    };

export type Payee =
  | { kind: "business" | "organisation" | "individual"; name: string }
  | { kind: "workers"; count: number; days: string | null; name: null };

export type EntryInput = {
  direction: Direction;
  bucket: Bucket;
  projectId: string | null;
  occurredOn: string;
  method: Method;
  currency: Currency;
  originalAmountMinor: number;
  fxRate: string;
  amountCents: number;
  feesCents: number;
  isEstimate: boolean;
  category: Category | null;
  description: string;
  donor: DonorChoice;
  /** The donor agreed to be named in public, on this day. */
  nameConsentOn: string | null;
  payee: Payee | null;
};

export type ParseContext = {
  /** "YYYY-MM-DD" in Dominica. */
  today: string;
  /**
   * Projects that can be chosen; matched by id (the form) or slug (a spreadsheet). With
   * `bucket`, an entry must be in its project's own books (the database checks it too).
   */
  projects: readonly { id: string; slug: string; bucket?: Bucket }[];
  /** Existing donors that can be chosen by id. */
  donorIds?: ReadonlySet<string>;
};

export type FieldErrors = Record<string, string>;
export type ParseResult<T> = { ok: true; value: T } | { ok: false; errors: FieldErrors };

/** The form's field names (the spreadsheet columns map onto them: lib/money-import.ts). */
export type EntryFields = Partial<
  Record<
    | "direction"
    | "bucket"
    | "project"
    | "occurredOn"
    | "method"
    | "currency"
    | "amount"
    | "fxRate"
    | "fees"
    | "category"
    | "description"
    | "donorChoice"
    | "donorName"
    | "donorLocation"
    | "donorCountry"
    | "donorVillage"
    | "donorContact"
    | "showName"
    | "consentOn"
    | "payeeKind"
    | "payeeName"
    | "workers"
    | "days",
    string
  >
>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function oneOf<T extends string>(list: readonly T[], value: string | undefined): T | null {
  return value !== undefined && (list as readonly string[]).includes(value) ? (value as T) : null;
}

function clean(value: string | undefined): string {
  return (value ?? "").trim().replace(/\s+/g, " ");
}

export function parseEntry(f: EntryFields, ctx: ParseContext): ParseResult<EntryInput> {
  const errors: FieldErrors = {};

  const direction = oneOf(DIRECTIONS, f.direction);
  if (!direction) errors.direction = "Choose money in or money out.";

  const bucket = oneOf(BUCKETS, f.bucket);
  if (!bucket) errors.bucket = "Choose which books this belongs to.";

  let projectId: string | null = null;
  const projectRaw = clean(f.project);
  if (projectRaw) {
    const match = ctx.projects.find((p) => p.id === projectRaw || p.slug === projectRaw);
    if (!match) errors.project = "That project isn't on the list.";
    else {
      projectId = match.id;
      if (bucket && match.bucket && match.bucket !== bucket) {
        errors.bucket = `This project's money is kept in the ${BUCKET_LABELS[match.bucket]} books. Choose those books, or another project.`;
      }
    }
  } else if (bucket === "restricted") {
    errors.project = "Restricted money is always for one project. Choose it.";
  }

  const occurredOn = parseDay(f.occurredOn ?? "");
  if (!occurredOn) errors.occurredOn = "Enter the date the money moved, like 2026-11-20.";
  else if (occurredOn > ctx.today) errors.occurredOn = "That date is in the future.";
  else if (occurredOn < "2020-01-01") errors.occurredOn = "That date is too far back.";

  const method = oneOf(METHODS, f.method);
  if (!method) errors.method = "Choose how the money moved.";
  const inKind = method === "in_kind";
  if (inKind && direction === "out") {
    errors.method = "In-kind is for gifts received. Record money out as cash, cheque or transfer.";
  }

  const currency = oneOf(CURRENCIES, f.currency || "XCD");
  if (!currency) errors.currency = "Choose a currency from the list.";

  const originalAmountMinor = parseAmount(f.amount ?? "");
  if (originalAmountMinor === null || originalAmountMinor <= 0) {
    errors.amount = "Enter the amount, like 250 or 1,250.50.";
  }

  let fxRate = "1";
  if (currency && currency !== "XCD") {
    const rate = parseRate(f.fxRate ?? "");
    if (!rate) errors.fxRate = `Enter how many EC$ one ${currency} was worth, like 2.70.`;
    else fxRate = rate;
  }

  let amountCents = 0;
  if (originalAmountMinor && originalAmountMinor > 0 && !errors.fxRate) {
    amountCents =
      currency === "XCD" ? originalAmountMinor : convertToEcCents(originalAmountMinor, fxRate);
    if (amountCents <= 0) errors.amount = "That works out at less than one EC$ cent.";
    if (amountCents > MAX_CENTS) errors.amount = "That is more than EC$10 million. Check it.";
  }

  let feesCents = 0;
  if (clean(f.fees)) {
    const fees = parseAmount(f.fees ?? "");
    if (fees === null) errors.fees = "Enter the fees in EC$, like 13.50, or leave it empty.";
    else if (inKind && fees > 0) errors.fees = "In-kind gifts have no bank fees.";
    else feesCents = fees;
  }

  const description = clean(f.description);
  if (!description) errors.description = "Say in a few words what this was for.";
  else if (description.length > DESCRIPTION_MAX) {
    errors.description = `Use ${DESCRIPTION_MAX} characters or fewer.`;
  }

  // Money out: what kind of spending, and who was paid.
  let category: Category | null = null;
  let payee: Payee | null = null;
  if (direction === "out") {
    category = oneOf(CATEGORIES, f.category);
    if (!category) errors.category = "Choose what the money was spent on.";

    const kind = oneOf(PAYEE_KINDS, f.payeeKind);
    if (!kind) {
      errors.payeeKind = "Choose who was paid.";
    } else if (kind === "workers") {
      const count = Number(clean(f.workers));
      if (!Number.isInteger(count) || count < 1 || count > 1000) {
        errors.workers = "Enter how many workers were paid, like 3.";
      }
      let days: string | null = null;
      if (clean(f.days)) {
        const d = clean(f.days);
        if (!/^\d{1,3}(\.\d)?$/.test(d) || Number(d) <= 0) {
          errors.days = "Enter the days worked, like 2 or 1.5, or leave it empty.";
        } else days = String(Number(d));
      }
      payee = { kind, count, days, name: null };
    } else {
      const name = clean(f.payeeName);
      if (!name) {
        errors.payeeName =
          kind === "individual"
            ? "Enter the person's name for our records. It is never shown in public."
            : "Enter the name of the business or group paid.";
      } else if (name.length > NAME_MAX) errors.payeeName = `Use ${NAME_MAX} characters or fewer.`;
      payee = { kind, name };
    }
  }

  // Money in: who gave it, and whether they agreed to be named.
  let donor: DonorChoice = { kind: "none" };
  let nameConsentOn: string | null = null;
  if (direction === "in") {
    const choice = clean(f.donorChoice) || "none";
    if (choice === "new") {
      const name = clean(f.donorName);
      const location = oneOf(DONOR_LOCATIONS, f.donorLocation);
      const country = clean(f.donorCountry || "DM").toUpperCase();
      const village = clean(f.donorVillage) ? oneOf(VILLAGES, clean(f.donorVillage)) : null;
      const contact = clean(f.donorContact) || null;
      if (!name) errors.donorName = "Enter the donor's name (kept private unless they agree).";
      else if (name.length > NAME_MAX) errors.donorName = `Use ${NAME_MAX} characters or fewer.`;
      if (!location) errors.donorLocation = "Choose local or diaspora.";
      if (!/^[A-Z]{2}$/.test(country)) {
        errors.donorCountry = "Use the two-letter country code, like DM, US, GB or CA.";
      }
      if (clean(f.donorVillage) && !village)
        errors.donorVillage = "Choose a village from the list.";
      if (contact && contact.length > 200) errors.donorContact = "Use 200 characters or fewer.";
      donor = { kind: "new", name, location: location ?? "local", country, village, contact };
    } else if (choice !== "none") {
      if (!UUID.test(choice) || (ctx.donorIds && !ctx.donorIds.has(choice))) {
        errors.donorChoice = "That donor isn't on the list.";
      } else donor = { kind: "existing", id: choice };
    }

    if (f.showName === "on" || f.showName === "yes") {
      if (donor.kind === "none") {
        errors.showName = "Choose or add the donor before recording their permission.";
      }
      const on = parseDay(f.consentOn ?? "");
      if (!on) errors.consentOn = "Enter the date they gave permission.";
      else if (on > ctx.today) errors.consentOn = "That date is in the future.";
      else nameConsentOn = on;
    }
  }

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      direction: direction!,
      bucket: bucket!,
      projectId,
      occurredOn: occurredOn!,
      method: method!,
      currency: currency!,
      originalAmountMinor: originalAmountMinor!,
      fxRate,
      amountCents,
      feesCents,
      isEstimate: inKind,
      category,
      description,
      donor,
      nameConsentOn,
      payee,
    },
  };
}

// ---------------------------------------------------------------------------
// Corrections
// ---------------------------------------------------------------------------

export type CorrectionInput = {
  /** Signed EC$ cents that bring the entry to the right amount. */
  adjustmentCents: number;
  occurredOn: string;
  description: string;
};

/**
 * A correction says what the entry should have been; the adjustment is the difference from
 * what the books show now (the original plus any corrections already made). Zero cancels
 * the entry fully (a reversal).
 */
export function parseCorrection(
  f: { correctAmount?: string; reason?: string; occurredOn?: string },
  ctx: { today: string; currentCents: number },
): ParseResult<CorrectionInput> {
  const errors: FieldErrors = {};
  const correct = parseAmount(f.correctAmount ?? "");
  if (correct === null) errors.correctAmount = "Enter the right amount in EC$, or 0 to cancel it.";
  else if (correct === ctx.currentCents) {
    errors.correctAmount = "That is the amount the books already show. Nothing to correct.";
  }

  const reason = clean(f.reason);
  if (!reason) errors.reason = "Say what was wrong, so anyone reading the books understands.";
  else if (reason.length > DESCRIPTION_MAX)
    errors.reason = `Use ${DESCRIPTION_MAX} characters or fewer.`;

  const occurredOn = parseDay(f.occurredOn ?? "") ?? ctx.today;
  if (occurredOn > ctx.today) errors.occurredOn = "That date is in the future.";

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: { adjustmentCents: correct! - ctx.currentCents, occurredOn, description: reason },
  };
}

// ---------------------------------------------------------------------------
// Bank checks
// ---------------------------------------------------------------------------

/** "2026-11" -> "2026-11-01", for a month that has ended in Dominica; else null. */
export function parseReconcileMonth(raw: string, today: string): string | null {
  const m = /^(\d{4})-(\d{2})$/.exec(raw.trim());
  if (!m) return null;
  const month = Number(m[2]);
  if (month < 1 || month > 12) return null;
  const first = `${m[1]}-${m[2]}-01`;
  return first < today.slice(0, 7) + "-01" ? first : null;
}

/** Months that can be checked: the last `count` months that have ended, newest first. */
export function recentEndedMonths(today: string, count = 12): string[] {
  const [y, m] = today.split("-").map(Number);
  const out: string[] = [];
  for (let i = 1; i <= count; i++) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    out.push(d.toISOString().slice(0, 7));
  }
  return out;
}
