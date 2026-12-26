/**
 * Get involved (plan, section 11), pure and unit-tested: the volunteer sign-up, the ideas
 * box and Report a problem. All three forms work without JavaScript and save privately; a
 * reported problem shows on the public Issues list only once staff publish it, and never
 * with the reporter's name or contact. The database checks the same sizes and rules
 * (migration *_get_involved). Saving lives in get-involved.server.ts.
 */

import { normaliseEmail } from "./auth/forms";
import { isVillage, normalisePhone } from "./contact";
import { isIssueKind, type IssueKind } from "./issues";
import type { Village } from "./places";

export const GET_INVOLVED_PATH = "/get-involved";
export const VOLUNTEER_PATH = "/get-involved/volunteer";
export const IDEAS_PATH = "/get-involved/ideas";
export const REPORT_PATH = "/get-involved/report";

/** Sizes, matched by the database's checks. */
export const LIMITS = {
  name: 100,
  phone: 40,
  email: 254,
  contact: 254,
  otherSkills: 300,
  availability: 300,
  note: 1000,
  idea: 2000,
  place: 160,
  description: 2000,
} as const;

// ---------------------------------------------------------------------------
// Volunteer sign-up
// ---------------------------------------------------------------------------

/** The skills on the form (plan, section 11), in the database's order. */
export const VOLUNTEER_SKILLS = [
  "building",
  "cooking",
  "coaching",
  "tech",
  "driving",
  "teaching",
] as const;
export type VolunteerSkill = (typeof VOLUNTEER_SKILLS)[number];

export const SKILL_LABELS: Record<VolunteerSkill, string> = {
  building: "Building and repairs",
  cooking: "Cooking",
  coaching: "Coaching sport",
  tech: "Tech: phones, computers, the website",
  driving: "Driving",
  teaching: "Teaching and homework help",
};

/** Short words for lists and the admin. */
export const SKILL_SHORT: Record<VolunteerSkill, string> = {
  building: "Building",
  cooking: "Cooking",
  coaching: "Coaching",
  tech: "Tech",
  driving: "Driving",
  teaching: "Teaching",
};

/**
 * The exact words a volunteer ticks to agree, stored with their sign-up (the consent
 * record). Change them only with a new version: old sign-ups keep the words they agreed to.
 */
export const VOLUNTEER_CONSENT_TEXT =
  "Yes, keep my details on Danphil Daniel's private volunteer list and contact me about helping out. My details are never published, sold or shared, and I can ask to be taken off the list at any time.";

export type VolunteerInput = {
  name: string;
  phone: string | null;
  email: string | null;
  village: Village | null;
  skills: VolunteerSkill[];
  otherSkills: string | null;
  availability: string | null;
  note: string | null;
  /** The project page they came from (checked against the projects on saving). */
  projectSlug: string | null;
};

export type FieldErrors = Record<string, string>;
export type FormValues = Record<string, string | string[]>;

export type Parse<T> =
  { ok: true; value: T } | { ok: false; errors: FieldErrors; values: FormValues };

function text(form: FormData, name: string): string {
  const v = form.get(name);
  return typeof v === "string" ? v.trim().replace(/\r\n?/g, "\n") : "";
}

function oneLine(form: FormData, name: string): string {
  return text(form, name).replace(/\s+/g, " ");
}

/** What was typed, sent back so a form with a mistake keeps everything. */
export function sentValues(form: FormData): FormValues {
  const out: FormValues = {};
  for (const [key, value] of form.entries()) {
    if (typeof value !== "string" || key.startsWith("$") || key.startsWith("cf-")) continue;
    const prev = out[key];
    if (prev === undefined) out[key] = value;
    else out[key] = Array.isArray(prev) ? [...prev, value] : [prev, value];
  }
  return out;
}

function sized(errors: FieldErrors, name: string, value: string, max: number): string | null {
  if (value.length > max)
    errors[name] = `Use ${max} characters or fewer (it is ${value.length} now).`;
  return value || null;
}

function villageFrom(form: FormData, errors: FieldErrors, required = false): Village | null {
  const raw = text(form, "village");
  if (!raw) {
    if (required) errors.village = "Choose the village.";
    return null;
  }
  if (!isVillage(raw)) {
    errors.village = "Choose a village from the list.";
    return null;
  }
  return raw;
}

/** A phone number or an email address (optional fields that let us ask more). */
export function contactFrom(raw: string): string | null {
  const value = raw.trim();
  if (!value || value.length > LIMITS.contact) return null;
  return value.includes("@") ? normaliseEmail(value) : normalisePhone(value);
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** A project's address from "?project=<slug>", or null for anything that can't be one. */
export function parseProjectSlug(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim().toLowerCase();
  return v.length <= 80 && SLUG.test(v) ? v : null;
}

export function parseVolunteer(form: FormData): Parse<VolunteerInput> {
  const values = sentValues(form);
  const errors: FieldErrors = {};

  const name = oneLine(form, "name");
  if (!name) errors.name = "Tell us your name.";
  else sized(errors, "name", name, LIMITS.name);

  const rawPhone = oneLine(form, "phone");
  const phone = rawPhone ? normalisePhone(rawPhone) : null;
  if (rawPhone && !phone) errors.phone = "Check the number: digits only, like 767 555 0100.";
  const rawEmail = text(form, "email");
  const email = rawEmail ? normaliseEmail(rawEmail) : null;
  if (rawEmail && !email) errors.email = "Check the email address, like name@example.com.";
  if (!rawPhone && !rawEmail) {
    errors.phone = "Give a phone or WhatsApp number (or an email below), so we can get in touch.";
  }

  const village = villageFrom(form, errors);

  const skills: VolunteerSkill[] = [];
  for (const s of form.getAll("skills")) {
    if (typeof s !== "string") continue;
    if (!(VOLUNTEER_SKILLS as readonly string[]).includes(s)) {
      errors.skills = "Choose from the list, or write it under “Something else”.";
    } else if (!skills.includes(s as VolunteerSkill)) skills.push(s as VolunteerSkill);
  }
  skills.sort((a, b) => VOLUNTEER_SKILLS.indexOf(a) - VOLUNTEER_SKILLS.indexOf(b));

  const otherSkills = sized(
    errors,
    "otherSkills",
    oneLine(form, "otherSkills"),
    LIMITS.otherSkills,
  );
  const availability = sized(
    errors,
    "availability",
    oneLine(form, "availability"),
    LIMITS.availability,
  );
  const note = sized(errors, "note", text(form, "note"), LIMITS.note);

  if (form.get("consent") !== "yes") {
    errors.consent = "Please tick this box, so we may keep your details and get in touch.";
  }

  if (Object.keys(errors).length) return { ok: false, errors, values };
  return {
    ok: true,
    value: {
      name,
      phone,
      email,
      village,
      skills,
      otherSkills,
      availability,
      note,
      projectSlug: parseProjectSlug(form.get("project")),
    },
  };
}

// ---------------------------------------------------------------------------
// Ideas box
// ---------------------------------------------------------------------------

export type IdeaInput = {
  idea: string;
  village: Village | null;
  name: string | null;
  contact: string | null;
};

export function parseIdea(form: FormData): Parse<IdeaInput> {
  const values = sentValues(form);
  const errors: FieldErrors = {};

  const idea = text(form, "idea");
  if (!idea) errors.idea = "Write your idea.";
  else sized(errors, "idea", idea, LIMITS.idea);

  const village = villageFrom(form, errors);
  const name = sized(errors, "name", oneLine(form, "name"), LIMITS.name);

  const rawContact = oneLine(form, "contact");
  const contact = rawContact ? contactFrom(rawContact) : null;
  if (rawContact && !contact) {
    errors.contact = "Give a phone number or an email address, or leave it empty.";
  }

  if (Object.keys(errors).length) return { ok: false, errors, values };
  return { ok: true, value: { idea, village, name, contact } };
}

// ---------------------------------------------------------------------------
// Report a problem
// ---------------------------------------------------------------------------

export type ReportInput = {
  kind: IssueKind;
  village: Village;
  place: string;
  description: string;
  /** Private, optional: never shown in public. */
  reporterName: string | null;
  reporterContact: string | null;
};

/** The words above the photo box: what (not) to put in it. */
export const REPORT_PHOTO_HINT =
  "A photo of the problem helps. Please leave out people's faces, car number plates and house numbers. We remove the hidden location details from every photo.";

export function parseReport(form: FormData): Parse<ReportInput> {
  const values = sentValues(form);
  const errors: FieldErrors = {};

  const kindRaw = text(form, "kind");
  const kind = isIssueKind(kindRaw) ? kindRaw : null;
  if (!kind) errors.kind = "Choose what kind of problem it is.";

  const village = villageFrom(form, errors, true);

  const place = oneLine(form, "place");
  if (!place) errors.place = "Say where it is, like “the bend below the school”.";
  else sized(errors, "place", place, LIMITS.place);

  const description = text(form, "description");
  if (!description) errors.description = "Tell us what is wrong.";
  else sized(errors, "description", description, LIMITS.description);

  const reporterName = sized(errors, "reporterName", oneLine(form, "reporterName"), LIMITS.name);
  const rawContact = oneLine(form, "reporterContact");
  const reporterContact = rawContact ? contactFrom(rawContact) : null;
  if (rawContact && !reporterContact) {
    errors.reporterContact = "Give a phone number or an email address, or leave it empty.";
  }

  if (Object.keys(errors).length) return { ok: false, errors, values };
  return {
    ok: true,
    value: {
      kind: kind!,
      village: village!,
      place,
      description,
      reporterName,
      reporterContact,
    },
  };
}

// ---------------------------------------------------------------------------
// Spam limits and the staff emails
// ---------------------------------------------------------------------------

/**
 * How many of each form one sender (and everyone together) may send: generous for people,
 * tight enough that a script can't flood the lists.
 */
export const GET_INVOLVED_RATE_LIMITS = {
  volunteer: { perSender10Min: 2, perSenderDay: 5, everyoneHour: 40 },
  idea: { perSender10Min: 3, perSenderDay: 10, everyoneHour: 60 },
  report: { perSender10Min: 3, perSenderDay: 10, everyoneHour: 40 },
} as const;

export type GetInvolvedForm = keyof typeof GET_INVOLVED_RATE_LIMITS;

const FORM_WORDS: Record<GetInvolvedForm, { subject: string; what: string }> = {
  volunteer: { subject: "New volunteer", what: "Someone signed up to volunteer" },
  idea: { subject: "New idea", what: "An idea came in through the ideas box" },
  report: { subject: "Problem reported", what: "A problem was reported" },
};

/**
 * The staff email about something new: no names, numbers or words from the sender (email
 * is not the place for the private list), just what came in and where to look.
 */
export function staffEmail(
  form: GetInvolvedForm,
  summary: string,
  adminUrl: string,
): { subject: string; text: string } {
  const words = FORM_WORDS[form];
  return {
    subject: `${words.subject}: ${summary}`,
    text: [
      `${words.what} on the website.`,
      ``,
      summary,
      ``,
      `See it in the admin (sign-in needed):`,
      adminUrl,
      ...(form === "report"
        ? [``, `It stays off the public Issues list until someone publishes it.`]
        : []),
    ].join("\n"),
  };
}

// ---------------------------------------------------------------------------
// The admin's side of the ideas box
// ---------------------------------------------------------------------------

export const IDEA_STATUSES = ["new", "noted", "taken_up"] as const;
export type IdeaStatus = (typeof IDEA_STATUSES)[number];

export const IDEA_STATUS_LABELS: Record<IdeaStatus, string> = {
  new: "New",
  noted: "Read and noted",
  taken_up: "Taken up",
};

export type IdeaReview = { status: IdeaStatus; staffNote: string | null; projectId: string | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** What became of an idea: its status, a private note, and the project it became. */
export function parseIdeaReview(
  form: FormData,
): { ok: true; value: IdeaReview } | { ok: false; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const status = text(form, "status");
  if (!(IDEA_STATUSES as readonly string[]).includes(status)) errors.status = "Choose a status.";
  const staffNote = sized(errors, "staffNote", text(form, "staffNote"), LIMITS.note);
  const project = text(form, "projectId");
  if (project && !UUID.test(project)) errors.projectId = "Choose a project from the list.";
  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: { status: status as IdeaStatus, staffNote, projectId: project || null },
  };
}
