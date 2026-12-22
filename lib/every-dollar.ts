/**
 * The Every Dollar page's rules (plan, section 5): which books a visitor is looking at, the
 * one SQL read of public money, and the sums the page shows. Pure, so it can be tested; the
 * cached database reads live in every-dollar.server.ts.
 *
 * Public means APPROVED. Pending entries never leave the database through this file: the
 * WHERE clause below is the only way in, and every-dollar.test.ts checks it against the
 * real migrations.
 */

import { ROLE_LABELS, type Role } from "./auth/roles";
import { summariseMoney, type MoneySummary } from "./ledger";

export const EVERY_DOLLAR_PATH = "/every-dollar";
export const EVERY_DOLLAR_CSV_PATH = "/every-dollar/data.csv";

export type Bucket = "campaign" | "fund" | "restricted";

// ---------------------------------------------------------------------------
// Which books: /every-dollar?books=campaign  (and ?project=<slug> for one project)
// ---------------------------------------------------------------------------

/**
 * "campaign-and-gifts" is the campaign's own money plus gifts for named projects, added
 * together and labelled so (the same total as the home page). The Fund is never added in.
 */
export type MoneyScope = "campaign-and-gifts" | "campaign" | "restricted" | "fund";

export const SCOPES: readonly MoneyScope[] = [
  "campaign-and-gifts",
  "campaign",
  "restricted",
  "fund",
];

export const DEFAULT_SCOPE: MoneyScope = "campaign-and-gifts";

export const SCOPE_BUCKETS: Record<MoneyScope, readonly Bucket[]> = {
  "campaign-and-gifts": ["campaign", "restricted"],
  campaign: ["campaign"],
  restricted: ["restricted"],
  fund: ["fund"],
};

/** Tab names. */
export const SCOPE_LABELS: Record<MoneyScope, string> = {
  "campaign-and-gifts": "Campaign + project gifts",
  campaign: "Campaign only",
  restricted: "Project gifts only",
  fund: "The Fund",
};

/** What a total is a total OF. Shown beside every total, so nothing is added up unlabelled. */
export const SCOPE_TOTAL_LABELS: Record<MoneyScope, string> = {
  "campaign-and-gifts":
    "Campaign money and gifts for named projects, added together. The Fund is not included.",
  campaign: "The campaign's own account only.",
  restricted: "Gifts given for one named project only (restricted gifts).",
  fund: "The Constituency Development Fund's own books only. Never added to the campaign's.",
};

/** One bucket's name in a list or a CSV row. */
export const BUCKET_LABELS: Record<Bucket, string> = {
  campaign: "Campaign",
  restricted: "Project gift",
  fund: "Fund",
};

export type MoneyView = {
  scope: MoneyScope;
  /** Only this project's entries (from a project page's money box). */
  project?: string;
};

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

type SearchParams = Record<string, string | string[] | undefined>;

function first(v: string | string[] | undefined): string | undefined {
  const s = Array.isArray(v) ? v[0] : v;
  return s?.trim().toLowerCase() || undefined;
}

/** The view from the URL. Anything unknown is ignored, so an old shared link still opens. */
export function parseMoneyView(params: SearchParams): MoneyView {
  const books = first(params.books);
  const scope =
    books && (SCOPES as readonly string[]).includes(books) ? (books as MoneyScope) : DEFAULT_SCOPE;
  const project = first(params.project);
  return project && SLUG.test(project) && project.length <= 120 ? { scope, project } : { scope };
}

function query(view: MoneyView): string {
  const q = new URLSearchParams();
  if (view.project) q.set("project", view.project);
  else if (view.scope !== DEFAULT_SCOPE) q.set("books", view.scope);
  const s = q.toString();
  return s ? `?${s}` : "";
}

export function everyDollarHref(view: MoneyView): string {
  return `${EVERY_DOLLAR_PATH}${query(view)}`;
}

/** The CSV of exactly what the page shows. */
export function csvHref(view: MoneyView): string {
  return `${EVERY_DOLLAR_CSV_PATH}${query(view)}`;
}

/** The buckets a view reads. One project's page reads all three (it lives in one of them). */
export function viewBuckets(view: MoneyView): readonly Bucket[] {
  return view.project ? ["campaign", "restricted", "fund"] : SCOPE_BUCKETS[view.scope];
}

// ---------------------------------------------------------------------------
// The one read of public money
// ---------------------------------------------------------------------------

/**
 * Approved entries only, newest first. Donor names come from donor_display_name(), which
 * gives the name only while a `name` consent stands; payee names only for businesses and
 * organisations (people paid are never named). A receipt is linked only as an approved,
 * public, redacted copy. No contact details, notes, user ids or names of staff: only the
 * roles of the two people who entered and approved each entry.
 *
 * $1: bucket names (text[]); $2: a project slug, or NULL for every project.
 */
export const PUBLIC_LEDGER_SQL = `
SELECT
  t.id,
  t.number,
  t.direction::text AS direction,
  t.bucket::text AS bucket,
  t.occurred_on::text AS occurred_on,
  t.amount_cents,
  t.fees_cents,
  t.original_currency::text AS original_currency,
  t.original_amount_minor,
  t.fx_rate::text AS fx_rate,
  t.method::text AS method,
  t.is_estimate,
  t.category::text AS category,
  t.description,
  p.slug AS project_slug,
  p.name AS project_name,
  CASE WHEN t.direction = 'in' THEN public.donor_display_name(t.donor_id) END AS donor_name,
  d.location::text AS donor_location,
  t.payee_kind::text AS payee_kind,
  CASE WHEN t.payee_kind IN ('business', 'organisation') THEN t.payee_name END AS payee_name,
  t.workers_count,
  t.work_days::text AS work_days,
  c.number AS corrects_number,
  cu.roles::text[] AS entered_by_roles,
  au.roles::text[] AS approved_by_roles,
  t.approved_at,
  t.is_sample,
  (SELECT r.id FROM public.documents r
    WHERE r.transaction_id = t.id AND r.kind = 'receipt' AND r.is_public
      AND r.redacted_from IS NOT NULL AND r.approved_at IS NOT NULL
    ORDER BY r.approved_at DESC LIMIT 1) AS receipt_id
FROM public.transactions t
JOIN public.users cu ON cu.id = t.created_by
JOIN public.users au ON au.id = t.approved_by
LEFT JOIN public.projects p ON p.id = t.project_id
LEFT JOIN public.donors d ON d.id = t.donor_id
LEFT JOIN public.transactions c ON c.id = t.correction_of
WHERE t.status = 'approved'
  AND t.bucket::text = ANY($1::text[])
  AND ($2::text IS NULL OR p.slug = $2::text)
ORDER BY t.occurred_on DESC, t.number DESC`;

/** Reconciliations of the given buckets ($1: text[]). The bank statement itself stays private. */
export const PUBLIC_RECONCILIATIONS_SQL = `
SELECT bucket::text AS bucket, month::text AS month, difference_cents, explanation,
       checked_at, is_sample
FROM public.reconciliations
WHERE bucket::text = ANY($1::text[])
ORDER BY month DESC, bucket`;

export type LedgerRow = {
  id: string;
  number: number;
  direction: string;
  bucket: string;
  occurred_on: string;
  amount_cents: number;
  fees_cents: number;
  original_currency: string;
  original_amount_minor: number;
  fx_rate: string;
  method: string;
  is_estimate: boolean;
  category: string | null;
  description: string;
  project_slug: string | null;
  project_name: string | null;
  donor_name: string | null;
  donor_location: string | null;
  payee_kind: string | null;
  payee_name: string | null;
  workers_count: number | null;
  work_days: string | null;
  corrects_number: number | null;
  entered_by_roles: string[];
  approved_by_roles: string[];
  approved_at: Date;
  is_sample: boolean;
  receipt_id: string | null;
};

export type ReconciliationRow = {
  bucket: string;
  month: string;
  difference_cents: number;
  explanation: string | null;
  checked_at: Date;
  is_sample: boolean;
};

export type TxMethod = "cash" | "bank_transfer" | "online" | "cheque" | "in_kind";
export type TxCategory =
  "materials" | "labour" | "transport" | "equipment" | "events" | "admin" | "fees" | "other";
export type PayeeKind = "business" | "individual" | "workers" | "organisation";

export type PublicEntry = {
  id: string;
  /** The public running number: "entry #42". */
  number: number;
  direction: "in" | "out";
  bucket: Bucket;
  /** "YYYY-MM-DD", the Dominica date the money moved. */
  occurredOn: string;
  amountCents: number;
  feesCents: number;
  originalCurrency: string;
  originalAmountMinor: number;
  fxRate: string;
  method: TxMethod;
  isEstimate: boolean;
  category: TxCategory | null;
  description: string;
  project: { slug: string; name: string } | null;
  /** Money in only: the name if they agreed, else "Anonymous donor". */
  donorName: string | null;
  donorLocation: "local" | "diaspora" | null;
  payee: {
    kind: PayeeKind | null;
    /** Businesses and organisations only. */
    name: string | null;
    workersCount: number | null;
    workDays: string | null;
  };
  correctsNumber: number | null;
  enteredByRoles: Role[];
  approvedByRoles: Role[];
  approvedAt: Date;
  isSample: boolean;
  /** An approved, redacted receipt, served by /files/<id>. */
  receiptId: string | null;
};

export type PublicReconciliation = {
  bucket: Bucket;
  /** "YYYY-MM-01" */
  month: string;
  differenceCents: number;
  explanation: string | null;
  checkedAt: Date;
  isSample: boolean;
};

const asRoles = (roles: string[] | null): Role[] =>
  (roles ?? []).filter((r): r is Role => r in ROLE_LABELS);

/** Database integers may arrive as bigint or string from some drivers; money must be exact. */
function int(v: unknown): number {
  const n = typeof v === "bigint" ? Number(v) : Number(v);
  if (!Number.isSafeInteger(n)) throw new Error(`Expected a whole number, got ${String(v)}`);
  return n;
}

export function toPublicEntry(r: LedgerRow): PublicEntry {
  return {
    id: r.id,
    number: int(r.number),
    direction: r.direction as PublicEntry["direction"],
    bucket: r.bucket as Bucket,
    occurredOn: r.occurred_on,
    amountCents: int(r.amount_cents),
    feesCents: int(r.fees_cents),
    originalCurrency: r.original_currency,
    originalAmountMinor: int(r.original_amount_minor),
    fxRate: r.fx_rate,
    method: r.method as TxMethod,
    isEstimate: r.is_estimate,
    category: (r.category as TxCategory | null) ?? null,
    description: r.description,
    project:
      r.project_slug && r.project_name ? { slug: r.project_slug, name: r.project_name } : null,
    donorName: r.direction === "in" ? (r.donor_name ?? "Anonymous donor") : null,
    donorLocation: (r.donor_location as PublicEntry["donorLocation"]) ?? null,
    payee: {
      kind: (r.payee_kind as PayeeKind | null) ?? null,
      name: r.payee_name,
      workersCount: r.workers_count === null ? null : int(r.workers_count),
      workDays: r.work_days,
    },
    correctsNumber: r.corrects_number === null ? null : int(r.corrects_number),
    enteredByRoles: asRoles(r.entered_by_roles),
    approvedByRoles: asRoles(r.approved_by_roles),
    approvedAt: r.approved_at,
    isSample: r.is_sample,
    receiptId: r.receipt_id,
  };
}

export function toPublicReconciliation(r: ReconciliationRow): PublicReconciliation {
  return {
    bucket: r.bucket as Bucket,
    month: r.month,
    differenceCents: int(r.difference_cents),
    explanation: r.explanation,
    checkedAt: r.checked_at,
    isSample: r.is_sample,
  };
}

// ---------------------------------------------------------------------------
// Words for one entry
// ---------------------------------------------------------------------------

export const METHOD_LABELS: Record<TxMethod, string> = {
  cash: "Cash",
  bank_transfer: "Bank transfer",
  online: "Online",
  cheque: "Cheque",
  in_kind: "In-kind gift",
};

export const CATEGORY_LABELS: Record<TxCategory, string> = {
  materials: "Materials",
  labour: "Labour",
  transport: "Transport",
  equipment: "Equipment",
  events: "Events",
  admin: "Admin and running costs",
  fees: "Bank and payment fees",
  other: "Other",
};

/** "2.0" -> "2", "1.50" -> "1.5" */
function trimNumber(s: string): string {
  return s.includes(".") ? s.replace(/0+$/, "").replace(/\.$/, "") : s;
}

/**
 * Who was paid. Businesses and organisations are always named; people paid for work are
 * counted, never named ("Labour: 3 workers, 2 days").
 */
export function payeeLabel(p: PublicEntry["payee"]): string {
  if (p.kind === "workers" && p.workersCount) {
    const workers = `${p.workersCount} ${p.workersCount === 1 ? "worker" : "workers"}`;
    if (!p.workDays) return `Labour: ${workers}`;
    const days = trimNumber(p.workDays);
    return `Labour: ${workers}, ${days} ${days === "1" ? "day" : "days"}`;
  }
  if (p.kind === "individual") return "A person (name kept private)";
  if (p.name) return p.name;
  if (p.kind === "business" || p.kind === "organisation") return "Business (name to be added)";
  return "Not recorded";
}

const ENTERED_BY_ORDER: readonly Role[] = ["treasurer", "admin"];
const APPROVED_BY_ORDER: readonly Role[] = ["board_member", "reviewer", "treasurer", "admin"];

function moneyRole(roles: readonly Role[], order: readonly Role[]): string {
  const role = order.find((r) => roles.includes(r));
  return role ? ROLE_LABELS[role] : "Staff member";
}

/** "Entered by the Treasurer, approved by a Reviewer". Roles only, never names. */
export function approvalLabel(e: Pick<PublicEntry, "enteredByRoles" | "approvedByRoles">): {
  enteredBy: string;
  approvedBy: string;
} {
  return {
    enteredBy: moneyRole(e.enteredByRoles, ENTERED_BY_ORDER),
    approvedBy: moneyRole(e.approvedByRoles, APPROVED_BY_ORDER),
  };
}

const minorFormats = new Map<string, Intl.NumberFormat>();

/**
 * The original amount of a foreign gift: "US$100.00 at EC$2.7 each". Null for EC$ entries.
 * Assumes two minor digits, true of the currencies the diaspora sends (USD, GBP, CAD, EUR).
 */
export function originalAmountLabel(
  e: Pick<PublicEntry, "originalCurrency" | "originalAmountMinor" | "fxRate">,
): string | null {
  if (e.originalCurrency === "XCD") return null;
  let fmt = minorFormats.get(e.originalCurrency);
  if (!fmt) {
    try {
      fmt = new Intl.NumberFormat("en-GB", {
        style: "currency",
        currency: e.originalCurrency,
        currencyDisplay: e.originalCurrency === "USD" ? "narrowSymbol" : "symbol",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    } catch {
      fmt = new Intl.NumberFormat("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    minorFormats.set(e.originalCurrency, fmt);
  }
  let amount = fmt.format(e.originalAmountMinor / 100);
  if (e.originalCurrency === "USD") amount = amount.replace(/^(-?)\$/, "$1US$");
  if (!fmt.resolvedOptions().currency) amount = `${e.originalCurrency} ${amount}`;
  return `${amount} at EC$${trimNumber(e.fxRate)} each`;
}

/** Entry number -> the numbers of the (public) entries that correct it. */
export function correctionsByEntry(entries: readonly PublicEntry[]): Map<number, number[]> {
  const map = new Map<number, number[]>();
  for (const e of [...entries].sort((a, b) => a.number - b.number)) {
    if (e.correctsNumber === null) continue;
    const list = map.get(e.correctsNumber) ?? [];
    list.push(e.number);
    map.set(e.correctsNumber, list);
  }
  return map;
}

// ---------------------------------------------------------------------------
// Sums (same rules as the home page: fees are spending, in-kind sits beside the totals)
// ---------------------------------------------------------------------------

const isMoney = (e: PublicEntry) => e.method !== "in_kind";

export function summariseEntries(entries: readonly PublicEntry[]): MoneySummary {
  return summariseMoney(entries);
}

/** What an entry adds to "Spent": money paid out, plus any fee on any money entry. */
function spentBy(e: PublicEntry): number {
  if (!isMoney(e)) return 0;
  return (e.direction === "out" ? e.amountCents : 0) + e.feesCents;
}

export type MonthTotals = {
  /** "YYYY-MM" */
  month: string;
  inCents: number;
  outCents: number;
};

function nextMonth(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

/**
 * Money in (raised, before fees) and out (spent, fees included) for every month from the
 * first entry to the last, oldest first; quiet months show as zero, not as gaps.
 */
export function monthlyInOut(entries: readonly PublicEntry[]): MonthTotals[] {
  const byMonth = new Map<string, MonthTotals>();
  for (const e of entries) {
    if (!isMoney(e)) continue;
    const month = e.occurredOn.slice(0, 7);
    const t = byMonth.get(month) ?? { month, inCents: 0, outCents: 0 };
    if (e.direction === "in") t.inCents += e.amountCents;
    t.outCents += spentBy(e);
    byMonth.set(month, t);
  }
  if (byMonth.size === 0) return [];
  const months = [...byMonth.keys()].sort();
  const out: MonthTotals[] = [];
  for (let m = months[0]; m <= months[months.length - 1]; m = nextMonth(m)) {
    out.push(byMonth.get(m) ?? { month: m, inCents: 0, outCents: 0 });
  }
  return out;
}

export type Share = { key: string; label: string; cents: number };

function sortShares(map: Map<string, Share>): Share[] {
  return [...map.values()]
    .filter((s) => s.cents !== 0)
    .sort((a, b) => b.cents - a.cents || a.label.localeCompare(b.label, "en"));
}

export const NO_PROJECT_LABEL = "General costs (no single project)";

/** Spending (fees included) by project, biggest first. */
export function spendingByProject(entries: readonly PublicEntry[]): Share[] {
  const map = new Map<string, Share>();
  for (const e of entries) {
    const cents = spentBy(e);
    if (!cents) continue;
    const key = e.project?.slug ?? "";
    const s = map.get(key) ?? { key, label: e.project?.name ?? NO_PROJECT_LABEL, cents: 0 };
    s.cents += cents;
    map.set(key, s);
  }
  return sortShares(map);
}

/** Spending by type (materials, labour, ...), with every bank fee under "fees". */
export function spendingByCategory(entries: readonly PublicEntry[]): Share[] {
  const map = new Map<string, Share>();
  const add = (cat: TxCategory, cents: number) => {
    if (!cents) return;
    const s = map.get(cat) ?? { key: cat, label: CATEGORY_LABELS[cat], cents: 0 };
    s.cents += cents;
    map.set(cat, s);
  };
  for (const e of entries) {
    if (!isMoney(e)) continue;
    if (e.direction === "out") add(e.category ?? "other", e.amountCents);
    add("fees", e.feesCents);
  }
  return sortShares(map);
}

export type AdminShare = {
  /** Admin and running costs plus every bank and payment fee. */
  runningCents: number;
  spentCents: number;
  /** "4%", "less than 1%", or null when nothing has been spent. */
  percentLabel: string | null;
};

/**
 * How much of the spending went on running costs rather than projects: spending in the
 * admin category plus every bank and payment fee, as a share of all spending.
 */
export function adminShare(entries: readonly PublicEntry[]): AdminShare {
  let running = 0;
  let spent = 0;
  for (const e of entries) {
    const s = spentBy(e);
    spent += s;
    if (!isMoney(e)) continue;
    running += e.feesCents;
    if (e.direction === "out" && (e.category === "admin" || e.category === "fees")) {
      running += e.amountCents;
    }
  }
  let percentLabel: string | null = null;
  if (spent > 0) {
    const pct = (running / spent) * 100;
    percentLabel = running > 0 && pct < 0.5 ? "less than 1%" : `${Math.round(Math.max(0, pct))}%`;
  }
  return { runningCents: running, spentCents: spent, percentLabel };
}

export type GiftOrigins = {
  localCents: number;
  diasporaCents: number;
  /** Gifts with no donor record (anonymous cash, collections). */
  unknownCents: number;
  /** In-kind gifts at their estimated value. Never part of the totals above. */
  inKindCents: number;
};

/** Money raised from home and from the diaspora (in-kind kept apart, at its estimate). */
export function giftOrigins(entries: readonly PublicEntry[]): GiftOrigins {
  const o: GiftOrigins = { localCents: 0, diasporaCents: 0, unknownCents: 0, inKindCents: 0 };
  for (const e of entries) {
    if (e.direction !== "in") continue;
    if (!isMoney(e)) {
      o.inKindCents += e.amountCents;
      continue;
    }
    if (e.donorLocation === "local") o.localCents += e.amountCents;
    else if (e.donorLocation === "diaspora") o.diasporaCents += e.amountCents;
    else o.unknownCents += e.amountCents;
  }
  return o;
}

// ---------------------------------------------------------------------------
// Bank checks: a "Reconciled" mark per month per bucket
// ---------------------------------------------------------------------------

export type MonthCheck = {
  /** "YYYY-MM" */
  month: string;
  byBucket: { bucket: Bucket; check: PublicReconciliation | null }[];
};

/**
 * Every month that has entries or a check, newest first, with each bucket's check (or
 * null: not checked yet). A month with no entries and no check is left out.
 */
export function monthChecks(
  entries: readonly PublicEntry[],
  checks: readonly PublicReconciliation[],
  buckets: readonly Bucket[],
): MonthCheck[] {
  const months = new Set<string>();
  for (const m of monthlyInOut(entries)) months.add(m.month);
  for (const c of checks) if (buckets.includes(c.bucket)) months.add(c.month.slice(0, 7));
  return [...months]
    .sort()
    .reverse()
    .map((month) => ({
      month,
      byBucket: buckets.map((bucket) => ({
        bucket,
        check: checks.find((c) => c.bucket === bucket && c.month.startsWith(month)) ?? null,
      })),
    }));
}

const monthName = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const monthShort = new Intl.DateTimeFormat("en-GB", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-10" -> "October 2026" (or "Oct 2026" short). */
export function formatMonth(ym: string, short = false): string {
  const d = new Date(`${ym.slice(0, 7)}-01T00:00:00Z`);
  return (short ? monthShort : monthName).format(d);
}

// ---------------------------------------------------------------------------
// CSV download (public fields only)
// ---------------------------------------------------------------------------

export const CSV_COLUMNS = [
  "entry_number",
  "date",
  "direction",
  "books",
  "project",
  "kind",
  "category",
  "what_for",
  "amount_ec",
  "fees_ec",
  "original_currency",
  "original_amount",
  "fx_rate",
  "estimated_value",
  "from_donor",
  "paid_to",
  "corrects_entry",
  "corrected_by",
  "entered_by_role",
  "approved_by_role",
  "approved_on",
  "receipt_link",
  "sample_data",
] as const;

/** Cents as a plain decimal for spreadsheets: 123450 -> "1234.50", -500 -> "-5.00". */
export function centsToDecimal(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

/**
 * One CSV cell. Text that a spreadsheet would run as a formula (=, +, -, @, tab, CR) gets a
 * leading apostrophe, and anything with a comma, quote or line break is quoted.
 */
export function csvCell(value: string | number | null, kind: "text" | "number" = "text"): string {
  if (value === null) return "";
  let s = String(value);
  if (kind === "text" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** The public ledger as CSV (UTF-8 with a BOM, so Excel shows EC$ and accents right). */
export function ledgerCsv(entries: readonly PublicEntry[], siteUrl: string): string {
  const correctedBy = correctionsByEntry(entries);
  const lines = [CSV_COLUMNS.join(",")];
  for (const e of [...entries].sort((a, b) => a.number - b.number)) {
    const { enteredBy, approvedBy } = approvalLabel(e);
    const foreign = e.originalCurrency !== "XCD";
    const cells: string[] = [
      csvCell(e.number, "number"),
      csvCell(e.occurredOn),
      csvCell(e.direction === "in" ? "money in" : "money out"),
      csvCell(BUCKET_LABELS[e.bucket]),
      csvCell(e.project?.name ?? null),
      csvCell(METHOD_LABELS[e.method]),
      csvCell(e.category ? CATEGORY_LABELS[e.category] : null),
      csvCell(e.description),
      csvCell(centsToDecimal(e.amountCents), "number"),
      csvCell(centsToDecimal(e.feesCents), "number"),
      csvCell(e.originalCurrency),
      csvCell(foreign ? centsToDecimal(e.originalAmountMinor) : null, "number"),
      csvCell(foreign ? trimNumber(e.fxRate) : null, "number"),
      csvCell(e.isEstimate ? "yes" : "no"),
      csvCell(e.donorName),
      csvCell(e.direction === "out" ? payeeLabel(e.payee) : null),
      csvCell(e.correctsNumber, "number"),
      csvCell((correctedBy.get(e.number) ?? []).join(" ") || null),
      csvCell(enteredBy),
      csvCell(approvedBy),
      csvCell(
        new Intl.DateTimeFormat("en-CA", { timeZone: "America/Dominica" }).format(e.approvedAt),
      ),
      csvCell(e.receiptId ? `${siteUrl}/files/${e.receiptId}` : null),
      csvCell(e.isSample ? "SAMPLE" : null),
    ];
    lines.push(cells.join(","));
  }
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
