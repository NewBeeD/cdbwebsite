/**
 * Hurricane and emergency mode's rules (plan, "Hurricane and emergency mode"), pure and
 * unit-tested: what the emergency page lists and how, the admin's item form, the
 * "Check on someone" form and its outcome, and the Relief project. The database checks the
 * same limits (migration *_emergency). Reads and writes live in emergency.server.ts; the
 * page itself is drawn by emergency-page.ts.
 */

import { normaliseEmail } from "./auth/forms";
import { isVillage, normalisePhone } from "./contact";
import { VILLAGE_LABELS, type Village } from "./places";
import { VILLAGES } from "./projects";

// ---------------------------------------------------------------------------
// What the page lists
// ---------------------------------------------------------------------------

export const EMERGENCY_KINDS = ["phone_number", "shelter", "road", "supply"] as const;
export type EmergencyKind = (typeof EMERGENCY_KINDS)[number];

export const EMERGENCY_STATUSES = ["open", "limited", "closed"] as const;
export type EmergencyStatus = (typeof EMERGENCY_STATUSES)[number];

/** Section headings on the page, in page order, with their in-page anchors. */
export const KIND_SECTIONS: Record<
  EmergencyKind,
  { heading: string; anchor: string; one: string }
> = {
  phone_number: { heading: "Emergency numbers", anchor: "numbers", one: "Emergency number" },
  shelter: { heading: "Shelters", anchor: "shelters", one: "Shelter" },
  road: { heading: "Roads", anchor: "roads", one: "Road" },
  supply: { heading: "Water and supplies", anchor: "supplies", one: "Supply point" },
};

/** Status words differ by kind: a shelter is "nearly full", a road "passable with care". */
export const STATUS_LABELS: Record<
  Exclude<EmergencyKind, "phone_number">,
  Record<EmergencyStatus, string>
> = {
  shelter: { open: "Open", limited: "Nearly full", closed: "Closed" },
  road: { open: "Open", limited: "Passable with care", closed: "Closed" },
  supply: { open: "Open", limited: "Running low", closed: "Closed" },
};

export const STATUS_UNKNOWN = "Not known yet";

/** The status in words, or null for a phone number (which has none). */
export function statusLabel(kind: EmergencyKind, status: EmergencyStatus | null): string | null {
  if (kind === "phone_number") return null;
  return status ? STATUS_LABELS[kind][status] : STATUS_UNKNOWN;
}

/** Village null means the whole constituency. */
export const WHOLE_CONSTITUENCY = "All three villages";

export function villageHeading(village: Village | null): string {
  if (village === null) return WHOLE_CONSTITUENCY;
  return village === "dublanc" ? "Dublanc (including Syndicate)" : VILLAGE_LABELS[village];
}

export type EmergencyItem = {
  id: string;
  kind: EmergencyKind;
  village: Village | null;
  position: number;
  name: string;
  details: string | null;
  phone: string | null;
  status: EmergencyStatus | null;
  isSample: boolean;
  updatedAt: Date;
};

export type VillageGroup<T> = { village: Village | null; heading: string; items: T[] };

/** The village order on the page: the whole constituency first, then each village. */
const GROUP_ORDER: readonly (Village | null)[] = [null, ...VILLAGES];

/**
 * One kind's items, grouped by village in page order (empty groups left out), each group
 * in the admin's order (position, then name).
 */
export function groupByVillage<T extends Pick<EmergencyItem, "village" | "position" | "name">>(
  items: readonly T[],
): VillageGroup<T>[] {
  return GROUP_ORDER.map((village) => ({
    village,
    heading: villageHeading(village),
    items: items
      .filter((i) => i.village === village)
      .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name, "en")),
  })).filter((g) => g.items.length > 0);
}

/** A phone number as a tel: link (digits and a leading +), or null if it has too few. */
export function telHref(phone: string): string | null {
  const plus = phone.trim().startsWith("+") ? "+" : "";
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 3 && digits.length <= 15 ? `tel:${plus}${digits}` : null;
}

// ---------------------------------------------------------------------------
// The admin's form for one item
// ---------------------------------------------------------------------------

export const ITEM_LIMITS = { name: 120, details: 500, phone: 40 } as const;

export type EmergencyItemInput = {
  kind: EmergencyKind;
  village: Village | null;
  position: number;
  name: string;
  details: string | null;
  phone: string | null;
  status: EmergencyStatus | null;
};

export type Parsed<T> = { ok: true; value: T } | { ok: false; errors: Record<string, string> };

function field(form: FormData, name: string): string {
  const v = form.get(name);
  return typeof v === "string" ? v : "";
}

const oneLine = (value: string) => value.trim().replace(/\s+/g, " ");
const text = (value: string) => value.trim().replace(/\r\n?/g, "\n");

export function isEmergencyKind(value: unknown): value is EmergencyKind {
  return typeof value === "string" && (EMERGENCY_KINDS as readonly string[]).includes(value);
}

export function isEmergencyStatus(value: unknown): value is EmergencyStatus {
  return typeof value === "string" && (EMERGENCY_STATUSES as readonly string[]).includes(value);
}

export function parseEmergencyItem(form: FormData): Parsed<EmergencyItemInput> {
  const errors: Record<string, string> = {};

  const rawKind = field(form, "kind");
  const kind = isEmergencyKind(rawKind) ? rawKind : null;
  if (!kind) errors.kind = "Choose what this is.";

  const rawVillage = field(form, "village");
  const village = rawVillage === "" || rawVillage === "all" ? null : rawVillage;
  if (village !== null && !isVillage(village)) errors.village = "Choose a village from the list.";

  const name = oneLine(field(form, "name"));
  if (!name) errors.name = "Give it a name, like “Colihaut Primary School”.";
  else if (name.length > ITEM_LIMITS.name)
    errors.name = `Use ${ITEM_LIMITS.name} characters or fewer.`;

  const details = text(field(form, "details"));
  if (details.length > ITEM_LIMITS.details) {
    errors.details = `Keep it under ${ITEM_LIMITS.details} characters (it is ${details.length} now).`;
  }

  const rawPhone = oneLine(field(form, "phone"));
  // Short numbers like 999 are allowed here (contact forms want 7+ digits; this doesn't).
  const phone = rawPhone || null;
  if (
    phone &&
    (phone.length > ITEM_LIMITS.phone || !telHref(phone) || !/^[+\d][\d\s().-]*$/.test(phone))
  ) {
    errors.phone = "Check the number: digits only, like 999 or 767 555 0100.";
  }
  if (kind === "phone_number" && !phone) errors.phone = "Give the number to call.";

  const rawStatus = field(form, "status");
  const status = rawStatus === "" || rawStatus === "unknown" ? null : rawStatus;
  if (status !== null && !isEmergencyStatus(status))
    errors.status = "Choose a status from the list.";

  const rawPosition = field(form, "position").trim();
  const position = rawPosition === "" ? 0 : Number(rawPosition);
  if (!Number.isInteger(position) || position < 0 || position > 10_000) {
    errors.position = "Use a whole number from 0 (first) up.";
  }

  if (Object.keys(errors).length > 0 || !kind) return { ok: false, errors };
  return {
    ok: true,
    value: {
      kind,
      village: village as Village | null,
      position,
      name,
      details: details || null,
      phone,
      // A phone number has no open / closed status.
      status: kind === "phone_number" ? null : (status as EmergencyStatus | null),
    },
  };
}

// ---------------------------------------------------------------------------
// "Check on someone"
// ---------------------------------------------------------------------------

export const CHECK_LIMITS = {
  personName: 100,
  whereabouts: 300,
  personPhone: 40,
  requesterName: 100,
  requesterContact: 254,
  relationship: 60,
  note: 1000,
} as const;

export type CheckInput = {
  personName: string;
  village: Village;
  whereabouts: string;
  personPhone: string | null;
  requesterName: string;
  requesterContact: string;
  relationship: string | null;
  note: string | null;
};

export type CheckField = keyof CheckInput;
export type CheckValues = Partial<Record<CheckField, string>>;
export type CheckErrors = Partial<Record<CheckField, string>>;

export type CheckParse =
  { ok: true; value: CheckInput } | { ok: false; errors: CheckErrors; values: CheckValues };

export const CHECK_FIELDS: readonly CheckField[] = [
  "personName",
  "village",
  "whereabouts",
  "personPhone",
  "note",
  "requesterName",
  "requesterContact",
  "relationship",
];

function sized(
  errors: CheckErrors,
  key: CheckField,
  value: string,
  missing: string | null,
): string | null {
  if (!value) {
    if (missing) errors[key] = missing;
    return null;
  }
  const max = CHECK_LIMITS[key as keyof typeof CHECK_LIMITS];
  if (value.length > max)
    errors[key] = `Use ${max} characters or fewer (it is ${value.length} now).`;
  return value;
}

export function parseCheckRequest(form: FormData): CheckParse {
  const values = Object.fromEntries(CHECK_FIELDS.map((k) => [k, field(form, k)])) as CheckValues;
  const errors: CheckErrors = {};

  const personName = sized(
    errors,
    "personName",
    oneLine(values.personName ?? ""),
    "Tell us who to check on.",
  );
  const rawVillage = values.village ?? "";
  const village = isVillage(rawVillage) ? rawVillage : null;
  if (!village) errors.village = "Choose their village.";
  const whereabouts = sized(
    errors,
    "whereabouts",
    oneLine(values.whereabouts ?? ""),
    "Tell us where to find them: the area, street or a landmark.",
  );

  const rawPersonPhone = oneLine(values.personPhone ?? "");
  const personPhone = rawPersonPhone ? normalisePhone(rawPersonPhone) : null;
  if (rawPersonPhone && !personPhone) {
    errors.personPhone = "Check the number: digits only, like 767 555 0100. Or leave it empty.";
  }

  const note = sized(errors, "note", text(values.note ?? ""), null);
  const requesterName = sized(
    errors,
    "requesterName",
    oneLine(values.requesterName ?? ""),
    "Tell us your name.",
  );

  const rawContact = oneLine(values.requesterContact ?? "");
  let requesterContact: string | null = null;
  if (!rawContact) {
    errors.requesterContact =
      "Give a phone, WhatsApp number or email, so we can tell you what we found.";
  } else {
    requesterContact = rawContact.includes("@")
      ? normaliseEmail(rawContact)
      : normalisePhone(rawContact);
    if (!requesterContact) {
      errors.requesterContact =
        "Check it: a number like +1 212 555 0100, or an email like name@example.com.";
    }
  }

  const relationship = sized(errors, "relationship", oneLine(values.relationship ?? ""), null);

  if (Object.keys(errors).length > 0) return { ok: false, errors, values };
  return {
    ok: true,
    value: {
      personName: personName!,
      village: village!,
      whereabouts: whereabouts!,
      personPhone,
      requesterName: requesterName!,
      requesterContact: requesterContact!,
      relationship,
      note,
    },
  };
}

/**
 * How many requests one sender (and everyone together) may send. Looser than the contact
 * form: after a storm one family may ask about several relatives, and many families at once.
 */
export const CHECK_RATE_LIMITS = {
  perSender10Min: 6,
  perSenderDay: 20,
  everyoneHour: 300,
} as const;

export const CHECK_OUTCOMES = ["safe", "needs_help", "not_reached"] as const;
export type CheckOutcome = (typeof CHECK_OUTCOMES)[number];

export const OUTCOME_LABELS: Record<CheckOutcome, string> = {
  safe: "Safe and well",
  needs_help: "Needs help",
  not_reached: "Not reached yet",
};

export function isCheckOutcome(value: unknown): value is CheckOutcome {
  return typeof value === "string" && (CHECK_OUTCOMES as readonly string[]).includes(value);
}

export function parseCheckOutcome(
  form: FormData,
): Parsed<{ outcome: CheckOutcome; outcomeNote: string | null }> {
  const errors: Record<string, string> = {};
  const raw = field(form, "outcome");
  if (!isCheckOutcome(raw)) errors.outcome = "Choose what you found.";
  const note = text(field(form, "outcomeNote"));
  if (note.length > CHECK_LIMITS.note) {
    errors.outcomeNote = `Keep it under ${CHECK_LIMITS.note} characters (it is ${note.length} now).`;
  }
  if (raw === "needs_help" && !note) errors.outcomeNote = "Say what help they need.";
  if (Object.keys(errors).length > 0 || !isCheckOutcome(raw)) return { ok: false, errors };
  return { ok: true, value: { outcome: raw, outcomeNote: note || null } };
}

// ---------------------------------------------------------------------------
// Relief
// ---------------------------------------------------------------------------

/** Relief gifts go to this project, in the restricted books (database check). */
export const RELIEF_PROJECT_SLUG = "relief";

/** What the admin's "Set up the Relief project" button creates. Editable afterwards. */
export const RELIEF_PROJECT_DEFAULTS = {
  slug: RELIEF_PROJECT_SLUG,
  name: "Storm and emergency relief",
  summary:
    "Money given for relief after a storm or disaster, kept in its own restricted books with the same receipts, two-person approval and public reporting as everything else.",
  villages: [...VILLAGES],
  status: "seeking_funds",
  bucket: "restricted",
} as const;
