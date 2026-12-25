// The content admin's rules (Prompt 4.2), pure and unit-tested: what each form accepts and
// how it turns into rows. Reads and writes live in content-admin.server.ts; who may do what
// lives in lib/auth/roles.ts (and again in the database).

import { STATUS_LABELS } from "./design/status";
import { EVENT_TYPES, type EventType } from "./events";
import { parseAmount, parseDay, VILLAGES, type VillageValue } from "./money-entry";
import { parseVideoUrl } from "./news";
import { toDesignStatus, type DbProjectStatus } from "./places";

export type FieldErrors = Record<string, string>;
export type Parsed<T> = { ok: true; value: T } | { ok: false; errors: FieldErrors };

/** What a form sent, kept so the form can show it again after an error. */
export type FormValues = Record<string, string | string[]>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

/** One text field, trimmed, with runs of spaces kept (body text keeps its line breaks). */
export function field(form: FormData, name: string): string {
  const v = form.get(name);
  return typeof v === "string" ? v.trim() : "";
}

function many(form: FormData, name: string): string[] {
  return form.getAll(name).filter((v): v is string => typeof v === "string");
}

function ticked(form: FormData, name: string): boolean {
  const v = form.get(name);
  return v === "on" || v === "yes" || v === "true";
}

/** The text fields of a form (files left out), to send back with errors. */
export function formValues(form: FormData): FormValues {
  const out: FormValues = {};
  for (const [key, value] of form.entries()) {
    if (typeof value !== "string" || key.startsWith("$")) continue;
    const prev = out[key];
    if (prev === undefined) out[key] = value;
    else out[key] = Array.isArray(prev) ? [...prev, value] : [prev, value];
  }
  return out;
}

function oneLine(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function tooLong(value: string, max: number): string | null {
  return value.length > max ? `Use ${max} characters or fewer.` : null;
}

/** "Bioche basketball court!" -> "bioche-basketball-court". Empty when nothing is left. */
export function slugify(text: string, max = 60): string {
  const slug = text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug.slice(0, max).replace(/-+$/g, "");
}

export const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function villagesFrom(form: FormData): VillageValue[] {
  const chosen = new Set(many(form, "villages"));
  return VILLAGES.filter((v) => chosen.has(v));
}

// ---------------------------------------------------------------------------
// Labels
// ---------------------------------------------------------------------------

export const DB_PROJECT_STATUSES = [
  "idea",
  "planning",
  "seeking_funds",
  "in_progress",
  "completed",
  "on_hold",
  "advocating",
] as const satisfies readonly DbProjectStatus[];

export function projectStatusLabel(status: DbProjectStatus): string {
  return STATUS_LABELS[toDesignStatus(status)];
}

export const ADVOCACY_TYPES = ["letter", "meeting", "petition", "follow_up"] as const;
export type AdvocacyType = (typeof ADVOCACY_TYPES)[number];
export const ADVOCACY_LABELS: Record<AdvocacyType, string> = {
  letter: "Letter",
  meeting: "Meeting",
  petition: "Petition",
  follow_up: "Follow-up",
};

export { EVENT_TYPES };

export const PHOTO_STAGES = ["before", "during", "after"] as const;
export type PhotoStage = (typeof PHOTO_STAGES)[number];
export const PHOTO_STAGE_LABELS: Record<PhotoStage, string> = {
  before: "Before the work",
  during: "During the work",
  after: "After the work",
};

/** Kinds of file uploaded on the documents screen (photos and money files have their own). */
export const FILE_KINDS = ["letter", "report", "constitution", "other"] as const;
export type FileKind = (typeof FILE_KINDS)[number];
export const FILE_KIND_LABELS: Record<FileKind, string> = {
  letter: "Letter",
  report: "Report",
  constitution: "Constitution or rules",
  other: "Other document",
};

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

export type ProjectInput = {
  name: string;
  slug: string;
  villages: VillageValue[];
  place: string | null;
  planSlug: string | null;
  status: DbProjectStatus;
  holdReason: string | null;
  summary: string;
  problem: string | null;
  beneficiaries: string | null;
  budgetCents: number | null;
  bucket: "campaign" | "fund" | "restricted";
  startOn: string | null;
  expectedFinishOn: string | null;
  finishedOn: string | null;
  leadId: string | null;
  isSample: boolean;
};

export type ProjectContext = {
  planSlugs: readonly string[];
  leadIds: ReadonlySet<string>;
};

function optionalDay(form: FormData, name: string, errors: FieldErrors): string | null {
  const raw = field(form, name);
  if (!raw) return null;
  const day = parseDay(raw);
  if (!day) errors[name] = "Enter a real date.";
  return day;
}

function optionalText(
  form: FormData,
  name: string,
  max: number,
  errors: FieldErrors,
): string | null {
  const v = field(form, name);
  const problem = tooLong(v, max);
  if (problem) errors[name] = problem;
  return v || null;
}

export function parseProject(form: FormData, ctx: ProjectContext): Parsed<ProjectInput> {
  const errors: FieldErrors = {};
  const name = oneLine(field(form, "name"));
  if (!name) errors.name = "Give the project a short name.";
  else if (name.length > 120) errors.name = "Use 120 characters or fewer.";

  const slug = field(form, "slug").toLowerCase() || slugify(name);
  if (!SLUG.test(slug) || slug.length > 60) {
    errors.slug = "Use small letters, numbers and dashes only, like bioche-court.";
  }

  const villages = villagesFrom(form);
  if (!villages.length) errors.villages = "Choose at least one village.";

  const status = field(form, "status") as DbProjectStatus;
  if (!(DB_PROJECT_STATUSES as readonly string[]).includes(status)) {
    errors.status = "Choose a status.";
  }
  const holdReason = optionalText(form, "holdReason", 300, errors);
  if (status === "on_hold" && !holdReason) {
    errors.holdReason = "Say why it is on hold. The reason is always shown in public.";
  }

  const summary = field(form, "summary");
  if (!summary) errors.summary = "Say in a sentence or two what the project is.";
  else if (summary.length > 600) errors.summary = "Use 600 characters or fewer.";

  const planSlug = field(form, "planSlug") || null;
  if (planSlug && !ctx.planSlugs.includes(planSlug))
    errors.planSlug = "Choose a plan from the list.";

  const budgetRaw = field(form, "budget");
  let budgetCents: number | null = null;
  if (budgetRaw) {
    budgetCents = parseAmount(budgetRaw);
    if (budgetCents === null) errors.budget = "Enter an amount in EC$, like 12500 or 12,500.00.";
  }

  const bucket = field(form, "bucket");
  if (bucket !== "campaign" && bucket !== "fund" && bucket !== "restricted") {
    errors.bucket = "Choose which books the project's money is kept in.";
  }

  const startOn = optionalDay(form, "startOn", errors);
  const expectedFinishOn = optionalDay(form, "expectedFinishOn", errors);
  const finishedOn = optionalDay(form, "finishedOn", errors);
  if (startOn && expectedFinishOn && expectedFinishOn < startOn) {
    errors.expectedFinishOn = "The expected finish can't be before the start.";
  }
  if (startOn && finishedOn && finishedOn < startOn) {
    errors.finishedOn = "The finish can't be before the start.";
  }

  const leadId = field(form, "leadId") || null;
  if (leadId && !ctx.leadIds.has(leadId)) errors.leadId = "Choose a project lead from the list.";

  const place = optionalText(form, "place", 120, errors);
  const problem = optionalText(form, "problem", 2000, errors);
  const beneficiaries = optionalText(form, "beneficiaries", 600, errors);

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      name,
      slug,
      villages,
      place: place ? oneLine(place) : null,
      planSlug,
      status,
      holdReason: status === "on_hold" ? holdReason : null,
      summary,
      problem,
      beneficiaries,
      budgetCents,
      bucket: bucket as ProjectInput["bucket"],
      startOn,
      expectedFinishOn,
      finishedOn,
      leadId,
      isSample: ticked(form, "isSample"),
    },
  };
}

// ---------------------------------------------------------------------------
// Milestones and advocacy actions
// ---------------------------------------------------------------------------

export type MilestoneInput = { title: string; weight: number | null };

export function parseMilestone(form: FormData): Parsed<MilestoneInput> {
  const errors: FieldErrors = {};
  const title = oneLine(field(form, "title"));
  if (!title) errors.title = 'Say what will be done, like "Pour the floor".';
  else if (title.length > 200) errors.title = "Use 200 characters or fewer.";
  const weightRaw = field(form, "weight");
  let weight: number | null = null;
  if (weightRaw) {
    weight = /^\d{1,4}$/.test(weightRaw) ? Number(weightRaw) : NaN;
    if (!Number.isInteger(weight) || weight <= 0) {
      errors.weight = "Use a whole number above 0, or leave it empty for equal shares.";
    }
  }
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { title, weight } };
}

export type MilestoneDoneInput = { doneOn: string; note: string | null };

export function parseMilestoneDone(form: FormData, today: string): Parsed<MilestoneDoneInput> {
  const errors: FieldErrors = {};
  const doneOn = parseDay(field(form, "doneOn"));
  if (!doneOn) errors.doneOn = "Enter the day it was finished.";
  else if (doneOn > today) errors.doneOn = "That day hasn't come yet.";
  const note = optionalText(form, "note", 500, errors);
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { doneOn: doneOn!, note } };
}

export type AdvocacyInput = {
  takenOn: string;
  type: AdvocacyType;
  sentTo: string;
  summary: string;
  response: string | null;
  responseOn: string | null;
};

export function parseAdvocacy(form: FormData, today: string): Parsed<AdvocacyInput> {
  const errors: FieldErrors = {};
  const takenOn = parseDay(field(form, "takenOn"));
  if (!takenOn) errors.takenOn = "Enter the day it was done.";
  else if (takenOn > today) errors.takenOn = "That day hasn't come yet.";
  const type = field(form, "type") as AdvocacyType;
  if (!(ADVOCACY_TYPES as readonly string[]).includes(type)) errors.type = "Choose what was done.";
  const sentTo = oneLine(field(form, "sentTo"));
  if (!sentTo) errors.sentTo = 'Say who it went to, like "Ministry of Public Works".';
  else if (sentTo.length > 200) errors.sentTo = "Use 200 characters or fewer.";
  const summary = field(form, "summary");
  if (!summary) errors.summary = "Say in a line what was asked.";
  else if (summary.length > 600) errors.summary = "Use 600 characters or fewer.";
  const response = optionalText(form, "response", 1000, errors);
  const responseOn = optionalDay(form, "responseOn", errors);
  if (responseOn && takenOn && responseOn < takenOn) {
    errors.responseOn = "The reply can't come before the action.";
  }
  if (responseOn && !response) errors.response = "Say what the reply was.";
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { takenOn: takenOn!, type, sentTo, summary, response, responseOn } };
}

// ---------------------------------------------------------------------------
// Photos and the consent check
// ---------------------------------------------------------------------------

export type PhotoConsentChoice =
  | { kind: "none" }
  | { kind: "existing"; id: string }
  | {
      kind: "new";
      subjectName: string;
      subjectIsMinor: boolean;
      givenBy: string;
      givenOn: string;
    };

export type PhotoInput = {
  caption: string | null;
  stage: PhotoStage | null;
  takenOn: string | null;
  showsPeople: boolean;
  publish: boolean;
  consent: PhotoConsentChoice;
};

/** The words staff tick before a photo of people goes public. */
export const PHOTO_PERMISSION_TEXT =
  "I have permission from everyone shown, and from a parent or guardian for any child.";

/**
 * A photo's details. A photo that shows people goes public only with a recorded photo
 * consent AND the permission box ticked (the database also refuses it without the consent).
 * `withStage` asks for before / during / after (project photos).
 */
export function parsePhoto(
  form: FormData,
  ctx: { today: string; consentIds: ReadonlySet<string> },
): Parsed<PhotoInput> {
  const errors: FieldErrors = {};
  const caption = optionalText(form, "caption", 300, errors);
  const stageRaw = field(form, "stage");
  const stage = (PHOTO_STAGES as readonly string[]).includes(stageRaw)
    ? (stageRaw as PhotoStage)
    : null;
  const takenOn = optionalDay(form, "takenOn", errors);
  if (takenOn && takenOn > ctx.today) errors.takenOn = "That day hasn't come yet.";

  const peopleRaw = field(form, "showsPeople");
  if (peopleRaw !== "yes" && peopleRaw !== "no") {
    errors.showsPeople = "Say whether anyone can be seen in the photo.";
  }
  const showsPeople = peopleRaw === "yes";
  const publish = ticked(form, "publish");

  let consent: PhotoConsentChoice = { kind: "none" };
  if (showsPeople) {
    const choice = field(form, "consentChoice");
    if (choice === "new") {
      const subjectName = oneLine(field(form, "consentSubject"));
      const subjectIsMinor = ticked(form, "consentMinor");
      const givenBy = oneLine(field(form, "consentGivenBy")) || (subjectIsMinor ? "" : subjectName);
      const givenOn = parseDay(field(form, "consentGivenOn"));
      if (!subjectName) errors.consentSubject = "Name the people who gave permission.";
      else if (subjectName.length > 300) errors.consentSubject = "Use 300 characters or fewer.";
      if (subjectIsMinor && !givenBy) {
        errors.consentGivenBy = "Name the parent or guardian who gave permission.";
      }
      if (!givenOn) errors.consentGivenOn = "Enter the day permission was given.";
      else if (givenOn > ctx.today) errors.consentGivenOn = "That day hasn't come yet.";
      consent = { kind: "new", subjectName, subjectIsMinor, givenBy, givenOn: givenOn ?? "" };
    } else if (choice) {
      if (ctx.consentIds.has(choice)) consent = { kind: "existing", id: choice };
      else errors.consentChoice = "Choose a permission from the list, or record a new one.";
    }
    if (publish) {
      if (consent.kind === "none" && !errors.consentChoice) {
        errors.consentChoice =
          "A photo of people goes on the website only with their recorded permission.";
      }
      if (!ticked(form, "permissionChecked")) {
        errors.permissionChecked = "Tick the box to confirm you have everyone's permission.";
      }
    }
  }

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { caption, stage, takenOn, showsPeople, publish, consent } };
}

/** Publishing a photo that was kept private: the same consent check, nothing else. */
export function parsePublishPhoto(
  form: FormData,
  ctx: { today: string; consentIds: ReadonlySet<string>; showsPeople: boolean },
): Parsed<{ consent: PhotoConsentChoice }> {
  if (!ctx.showsPeople) return { ok: true, value: { consent: { kind: "none" } } };
  const copy = new FormData();
  for (const [k, v] of form.entries()) copy.append(k, v);
  copy.set("showsPeople", "yes");
  copy.set("publish", "on");
  const parsed = parsePhoto(copy, ctx);
  return parsed.ok ? { ok: true, value: { consent: parsed.value.consent } } : parsed;
}

// ---------------------------------------------------------------------------
// News posts (updates)
// ---------------------------------------------------------------------------

export const UPDATE_BODY_MAX = 10_000;

export type UpdateInput = {
  title: string;
  body: string;
  projectId: string | null;
  villages: VillageValue[];
  /** A Facebook video link (lib/news.ts parseVideoUrl), or null. */
  videoUrl: string | null;
  publish: boolean;
  isSample: boolean;
};

/**
 * A news post. `projectIds` are the projects this person may post about; `needsProject`
 * is set for a project lead, whose posts must be about one of their own projects.
 */
export function parseUpdate(
  form: FormData,
  ctx: { projectIds: ReadonlySet<string>; needsProject: boolean },
): Parsed<UpdateInput> {
  const errors: FieldErrors = {};
  const title = oneLine(field(form, "title"));
  if (!title) errors.title = "Give the post a title.";
  else if (title.length > 160) errors.title = "Use 160 characters or fewer.";
  const body = field(form, "body").replace(/\r\n/g, "\n");
  if (!body) errors.body = "Write the post.";
  else if (body.length > UPDATE_BODY_MAX)
    errors.body = `Use ${UPDATE_BODY_MAX} characters or fewer.`;
  const projectId = field(form, "projectId") || null;
  if (projectId && !ctx.projectIds.has(projectId)) {
    errors.projectId = "Choose one of your projects from the list.";
  } else if (!projectId && ctx.needsProject) {
    errors.projectId = "Choose which of your projects the post is about.";
  }
  const rawVideo = field(form, "videoUrl").trim();
  let videoUrl: string | null = null;
  if (rawVideo) {
    const video = parseVideoUrl(rawVideo);
    if (video.ok) videoUrl = video.url;
    else errors.videoUrl = video.error;
  }
  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      title,
      body,
      projectId,
      villages: villagesFrom(form),
      videoUrl,
      publish: field(form, "intent") === "publish",
      isSample: ticked(form, "isSample"),
    },
  };
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

/** Dominica keeps Atlantic Standard Time all year (UTC-4, no summer time). */
const DOMINICA_OFFSET = "-04:00";
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** A Dominica date and time as an instant. */
export function dominicaInstant(day: string, time: string): Date {
  return new Date(`${day}T${time}:00${DOMINICA_OFFSET}`);
}

/** An instant as Dominica's "YYYY-MM-DD" and "HH:MM", for the form's boxes. */
export function dominicaParts(at: Date): { day: string; time: string } {
  const shifted = new Date(at.getTime() - 4 * 60 * 60 * 1000);
  const iso = shifted.toISOString();
  return { day: iso.slice(0, 10), time: iso.slice(11, 16) };
}

export type EventInput = {
  title: string;
  description: string | null;
  type: EventType;
  startsAt: Date;
  endsAt: Date | null;
  place: string;
  village: VillageValue | null;
  audience: string | null;
  organiser: string;
  contactName: string | null;
  contactPhone: string | null;
  isFree: boolean;
  /** Planned, but the day may still move: shown as "March 2027, date to be confirmed". */
  dateToConfirm: boolean;
  approved: boolean;
  recap: string | null;
  isSample: boolean;
};

export function parseEvent(form: FormData): Parsed<EventInput> {
  const errors: FieldErrors = {};
  const title = oneLine(field(form, "title"));
  if (!title) errors.title = "Give the event a name.";
  else if (title.length > 160) errors.title = "Use 160 characters or fewer.";
  const type = field(form, "type") as EventType;
  if (!EVENT_TYPES.includes(type)) errors.type = "Choose what kind of event it is.";

  const day = parseDay(field(form, "startDay"));
  if (!day) errors.startDay = "Enter the day it happens.";
  const time = field(form, "startTime");
  if (!TIME.test(time)) errors.startTime = "Enter the start time, like 16:00.";
  const startsAt = day && TIME.test(time) ? dominicaInstant(day, time) : null;

  let endsAt: Date | null = null;
  const endTime = field(form, "endTime");
  const endDayRaw = field(form, "endDay");
  if (endTime || endDayRaw) {
    const endDay = endDayRaw ? parseDay(endDayRaw) : day;
    if (endDayRaw && !endDay) errors.endDay = "Enter a real date.";
    if (!TIME.test(endTime)) errors.endTime = "Enter the end time, like 18:00.";
    else if (endDay) {
      endsAt = dominicaInstant(endDay, endTime);
      if (startsAt && endsAt < startsAt) errors.endTime = "It can't end before it starts.";
    }
  }

  const place = oneLine(field(form, "place"));
  if (!place) errors.place = 'Say where, like "Bioche basketball court".';
  else if (place.length > 160) errors.place = "Use 160 characters or fewer.";
  const villageRaw = field(form, "village");
  const village = (VILLAGES as readonly string[]).includes(villageRaw)
    ? (villageRaw as VillageValue)
    : null;
  const organiser = oneLine(field(form, "organiser"));
  if (!organiser) errors.organiser = "Say who is organising it.";
  else if (organiser.length > 160) errors.organiser = "Use 160 characters or fewer.";

  const description = optionalText(form, "description", 2000, errors);
  const audience = optionalText(form, "audience", 160, errors);
  const contactName = optionalText(form, "contactName", 120, errors);
  const contactPhone = optionalText(form, "contactPhone", 40, errors);
  const recap = optionalText(form, "recap", 2000, errors);

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      title,
      description,
      type,
      startsAt: startsAt!,
      endsAt,
      place,
      village,
      audience,
      organiser,
      contactName,
      contactPhone,
      isFree: ticked(form, "isFree"),
      dateToConfirm: ticked(form, "dateToConfirm"),
      approved: ticked(form, "approved"),
      recap,
      isSample: ticked(form, "isSample"),
    },
  };
}

// ---------------------------------------------------------------------------
// Documents (PDF files)
// ---------------------------------------------------------------------------

export type FileInput = {
  title: string;
  kind: FileKind;
  projectId: string | null;
  publish: boolean;
};

export function parseFileUpload(
  form: FormData,
  ctx: { projectIds: ReadonlySet<string> },
): Parsed<FileInput> {
  const errors: FieldErrors = {};
  const title = oneLine(field(form, "title"));
  if (!title) errors.title = "Give the file a title people will understand.";
  else if (title.length > 160) errors.title = "Use 160 characters or fewer.";
  const kind = field(form, "kind") as FileKind;
  if (!(FILE_KINDS as readonly string[]).includes(kind))
    errors.kind = "Choose what kind of file it is.";
  const projectId = field(form, "projectId") || null;
  if (projectId && !ctx.projectIds.has(projectId))
    errors.projectId = "Choose a project from the list.";
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { title, kind, projectId, publish: ticked(form, "publish") } };
}

// ---------------------------------------------------------------------------
// Site settings
// ---------------------------------------------------------------------------

export type SettingsInput = {
  emergencyMode: boolean;
  emergencyMessage: string | null;
  whatsappUrl: string | null;
};

const WHATSAPP_HOSTS = new Set(["whatsapp.com", "www.whatsapp.com", "chat.whatsapp.com", "wa.me"]);

/** A WhatsApp invite or channel link (https only), or null if it isn't one. */
export function parseWhatsAppUrl(raw: string): string | null {
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== "https:" || !WHATSAPP_HOSTS.has(url.hostname)) return null;
    if (url.username || url.password || url.port) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function parseSettings(form: FormData): Parsed<SettingsInput> {
  const errors: FieldErrors = {};
  const emergencyMode = field(form, "emergencyMode") === "on";
  const emergencyMessage = field(form, "emergencyMessage") || null;
  if (emergencyMode && !emergencyMessage) {
    errors.emergencyMessage =
      "Write the message for the banner before switching emergency mode on.";
  } else if (emergencyMessage && emergencyMessage.length > 500) {
    errors.emergencyMessage =
      "Use 500 characters or fewer. Keep it short: people read it on a phone.";
  }
  const rawUrl = field(form, "whatsappUrl");
  const whatsappUrl = rawUrl ? parseWhatsAppUrl(rawUrl) : null;
  if (rawUrl && !whatsappUrl) {
    errors.whatsappUrl =
      "Paste the full WhatsApp link, starting https://whatsapp.com/channel/ or https://chat.whatsapp.com/.";
  }
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { emergencyMode, emergencyMessage, whatsappUrl } };
}

// ---------------------------------------------------------------------------
// Audit log viewer
// ---------------------------------------------------------------------------

/** Tables that can appear in the audit log, for the filter. */
export const AUDIT_TABLES = [
  "transactions",
  "documents",
  "reconciliation_drafts",
  "reconciliations",
  "donors",
  "consents",
  "projects",
  "milestones",
  "advocacy_actions",
  "project_partners",
  "volunteer_sessions",
  "volunteer_thanks",
  "project_problems",
  "updates",
  "events",
  "promises",
  "promise_changes",
  "past_promises",
  "contact_messages",
  "site_settings",
  "users",
] as const;
export type AuditTable = (typeof AUDIT_TABLES)[number];

export const AUDIT_PAGE_SIZE = 50;

export type AuditFilters = {
  userId: string | null;
  /** "system": changes with no app user behind them (seed, migrations). */
  system: boolean;
  table: AuditTable | null;
  from: string | null;
  to: string | null;
  /** Show entries older than this id (the "Older" link). */
  before: bigint | null;
};

function param(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

/** The viewer's filters from the address bar. Anything unrecognised is ignored. */
export function parseAuditFilters(
  params: Record<string, string | string[] | undefined>,
): AuditFilters {
  const user = param(params.user);
  const table = param(params.table);
  const from = parseDay(param(params.from));
  const to = parseDay(param(params.to));
  const before = param(params.before);
  return {
    userId: isUuid(user) ? user.toLowerCase() : null,
    system: user === "system",
    table: (AUDIT_TABLES as readonly string[]).includes(table) ? (table as AuditTable) : null,
    from,
    to: to && (!from || to >= from) ? to : null,
    before: /^\d{1,18}$/.test(before) ? BigInt(before) : null,
  };
}

/** The address of the viewer with these filters (and optionally a page). */
export function auditHref(filters: AuditFilters, before?: bigint | null): string {
  const q = new URLSearchParams();
  if (filters.userId) q.set("user", filters.userId);
  else if (filters.system) q.set("user", "system");
  if (filters.table) q.set("table", filters.table);
  if (filters.from) q.set("from", filters.from);
  if (filters.to) q.set("to", filters.to);
  if (before) q.set("before", String(before));
  const s = q.toString();
  return s ? `/admin/audit?${s}` : "/admin/audit";
}

/** Dominica days as the instants they start and end, for the date filter. */
export function auditRange(filters: AuditFilters): { gte?: Date; lt?: Date } {
  const range: { gte?: Date; lt?: Date } = {};
  if (filters.from) range.gte = dominicaInstant(filters.from, "00:00");
  if (filters.to) {
    const next = new Date(dominicaInstant(filters.to, "00:00").getTime() + 24 * 60 * 60 * 1000);
    range.lt = next;
  }
  return range;
}

export type FieldChange = { field: string; before: string | null; after: string | null };

/** Fields that change on every write and say nothing about it. */
const NOISE = new Set(["updated_at"]);

function show(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value === "string") return value;
  return JSON.stringify(value);
}

/**
 * What a change did, field by field: every field of a new or deleted row, and only the
 * fields that differ for an update.
 */
export function auditChanges(oldData: unknown, newData: unknown): FieldChange[] {
  const before = (oldData && typeof oldData === "object" ? oldData : {}) as Record<string, unknown>;
  const after = (newData && typeof newData === "object" ? newData : {}) as Record<string, unknown>;
  const fields = [...new Set([...Object.keys(before), ...Object.keys(after)])];
  const isUpdate = oldData != null && newData != null;
  return fields
    .filter((f) => !(isUpdate && NOISE.has(f)))
    .map((f) => ({ field: f, before: show(before[f]), after: show(after[f]) }))
    .filter((c) => !isUpdate || c.before !== c.after)
    .filter((c) => isUpdate || c.before !== null || c.after !== null);
}
