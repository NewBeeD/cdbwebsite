import "server-only";
import { randomUUID } from "node:crypto";
import { rateVerdict, type RateVerdict } from "./contact";
import { slugify } from "./content-admin";
import { getDb } from "./db";
import { emailConfig, resendSender, type EmailSender } from "./email";
import { SUBMIT_RATE_LIMITS, submissionEmail, type EventSubmission } from "./event-submit";
import { dominicaDay, eventWhenText } from "./events";
import { absoluteUrl } from "./site";

// "Submit your event": saving a submission (hidden until approved), its rate limit and the
// staff email. The sender's name and contact are private: only the admin pages read them.

const MINUTE = 60_000;

/** May this sender send in one more event now? */
export async function checkSubmitRate(hash: string, now = new Date()): Promise<RateVerdict> {
  const db = getDb().event;
  const since = (minutes: number) => new Date(now.getTime() - minutes * MINUTE);
  const [sender10Min, senderDay, everyoneHour] = await Promise.all([
    db.count({ where: { senderHash: hash, submittedAt: { gte: since(10) } } }),
    db.count({ where: { senderHash: hash, submittedAt: { gte: since(24 * 60) } } }),
    db.count({ where: { submittedAt: { gte: since(60) } } }),
  ]);
  return rateVerdict({ sender10Min, senderDay, everyoneHour }, SUBMIT_RATE_LIMITS);
}

/**
 * Save a submission with no staff actor (the database then insists it is hidden and stamps
 * the time). The address is the title and day, made unique, as for staff-added events.
 */
export async function saveSubmission(
  input: EventSubmission,
  hash: string,
): Promise<{ id: string }> {
  const db = getDb();
  const base = `${slugify(input.event.title, 48) || "event"}-${dominicaDay(input.event.startsAt)}`;
  let slug = base;
  for (let n = 2; (await db.event.count({ where: { slug } })) > 0; n++) {
    slug = n < 50 ? `${base}-${n}` : `${base}-${randomUUID().slice(0, 8)}`;
  }
  const e = input.event;
  return db.event.create({
    data: {
      slug,
      title: e.title,
      description: e.description,
      type: e.type,
      startsAt: e.startsAt,
      endsAt: e.endsAt,
      place: e.place,
      village: e.village,
      audience: e.audience,
      organiser: e.organiser,
      contactName: e.contactName,
      contactPhone: e.contactPhone,
      isFree: e.isFree,
      dateToConfirm: false,
      approved: false,
      submittedByName: input.sender.name,
      submittedContact: input.sender.contact,
      submittedNote: input.sender.note,
      submittedAt: new Date(),
      senderHash: hash,
    },
    select: { id: true },
  });
}

/**
 * Tell staff a submission is waiting (best effort: run it after the response). With email
 * not set up it simply waits in the admin's queue.
 */
export async function notifySubmission(
  id: string,
  input: EventSubmission,
  sender?: EmailSender,
): Promise<void> {
  const config = emailConfig();
  if (!config.enabled) {
    console.info(`Event submission ${id} saved; no email sent (${config.reason}).`);
    return;
  }
  const { subject, text } = submissionEmail(
    {
      title: input.event.title,
      organiser: input.event.organiser,
      when: eventWhenText({ ...input.event, dateToConfirm: false }),
    },
    absoluteUrl(`/admin/content/events/${id}`),
  );
  try {
    await (sender ?? resendSender(config.apiKey)).send(
      { to: config.adminTo, subject, text },
      config.from,
    );
  } catch (error) {
    console.error(`Event submission ${id} saved, but the email to staff failed`, error);
  }
}
