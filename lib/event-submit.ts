/**
 * "Submit your event" (plan, section 7), pure and unit-tested: what the public form accepts.
 * Village councils, clubs and churches send in their events; each one waits, hidden, until
 * staff approve it (the database forces that too: *_events_calendar migration). Who sent
 * it in, and how to reach them, stays private. Saving lives in event-submit.server.ts.
 */

import { normalisePhone } from "./contact";
import { parseEvent, type EventInput, type FieldErrors } from "./content-admin";
import { SUBMIT_LIMITS } from "./events";

export { SUBMIT_LIMITS, SUBMIT_PERMISSION_TEXT } from "./events";

export type EventSubmission = {
  /** The public details. Never approved, never SAMPLE, no recap: the database checks. */
  event: Omit<EventInput, "approved" | "recap" | "isSample">;
  /** Private: for staff only. */
  sender: { name: string; contact: string; note: string | null };
};

export type SubmitField =
  | "title"
  | "type"
  | "description"
  | "audience"
  | "isFree"
  | "startDay"
  | "startTime"
  | "endDay"
  | "endTime"
  | "place"
  | "village"
  | "organiser"
  | "contactName"
  | "contactPhone"
  | "senderName"
  | "senderContact"
  | "senderNote"
  | "permission";

export type SubmitValues = Partial<Record<SubmitField, string>>;

export type SubmitParse =
  { ok: true; value: EventSubmission } | { ok: false; errors: FieldErrors; values: SubmitValues };

const FIELDS: readonly SubmitField[] = [
  "title",
  "type",
  "description",
  "audience",
  "isFree",
  "startDay",
  "startTime",
  "endDay",
  "endTime",
  "place",
  "village",
  "organiser",
  "contactName",
  "contactPhone",
  "senderName",
  "senderContact",
  "senderNote",
  "permission",
];

function text(form: FormData, name: string): string {
  const v = form.get(name);
  return typeof v === "string" ? v.trim() : "";
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** A phone number or an email address, so staff can check the details. */
export function parseSenderContact(raw: string): string | null {
  const value = raw.trim();
  if (!value || value.length > SUBMIT_LIMITS.contact) return null;
  if (value.includes("@")) return EMAIL.test(value) ? value.toLowerCase() : null;
  return normalisePhone(value);
}

/** The public form, checked. A mistake keeps everything typed. */
export function parseEventSubmission(form: FormData, now = new Date()): SubmitParse {
  const values: SubmitValues = Object.fromEntries(FIELDS.map((f) => [f, text(form, f)]));
  const parsed = parseEvent(form);
  const errors: FieldErrors = parsed.ok ? {} : { ...parsed.errors };

  // Friendlier words for the public than the admin form's.
  if (errors.organiser) errors.organiser = "Say which council, club, church or group runs it.";
  if (parsed.ok && (parsed.value.endsAt ?? parsed.value.startsAt) < now) {
    errors.startDay = "This day has passed. Send in events that are still to come.";
  }

  const senderName = text(form, "senderName").replace(/\s+/g, " ");
  if (!senderName) errors.senderName = "Tell us your name, so we know who sent it.";
  else if (senderName.length > SUBMIT_LIMITS.name) {
    errors.senderName = `Use ${SUBMIT_LIMITS.name} characters or fewer.`;
  }
  const contact = parseSenderContact(text(form, "senderContact"));
  if (!contact) {
    errors.senderContact = "Give a phone number or an email address, so we can check the details.";
  }
  const note = text(form, "senderNote");
  if (note.length > SUBMIT_LIMITS.note) {
    errors.senderNote = `Use ${SUBMIT_LIMITS.note} characters or fewer.`;
  }
  if (form.get("permission") !== "yes") {
    errors.permission = "Please tick this box to send the event in.";
  }

  if (!parsed.ok || Object.keys(errors).length) return { ok: false, errors, values };
  const { approved: _a, recap: _r, isSample: _s, ...event } = parsed.value;
  void _a;
  void _r;
  void _s;
  return {
    ok: true,
    value: {
      // Planning in advance is staff's call: a submission has a real day.
      event: { ...event, dateToConfirm: false },
      sender: { name: senderName, contact: contact!, note: note || null },
    },
  };
}

/**
 * How many events one sender (and everyone together) may send in: a busy church secretary
 * sends a handful, a script sends hundreds.
 */
export const SUBMIT_RATE_LIMITS = {
  perSender10Min: 3,
  perSenderDay: 8,
  everyoneHour: 30,
} as const;

/** The staff email about a new submission: no private details, just where to look. */
export function submissionEmail(
  event: { title: string; organiser: string; when: string },
  adminUrl: string,
): { subject: string; text: string } {
  return {
    subject: `Event sent in: ${event.title}`,
    text: [
      `An event was sent in through "Submit your event" and is waiting for approval.`,
      ``,
      `${event.title}`,
      `Run by: ${event.organiser}`,
      `When: ${event.when}`,
      ``,
      `Check the details with the sender, then approve it (or delete it):`,
      adminUrl,
      ``,
      `It stays off the website until someone approves it.`,
    ].join("\n"),
  };
}
