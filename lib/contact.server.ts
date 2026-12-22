import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { getDb } from "./db";
import { notificationEmail, rateVerdict, type ContactInput, type RateVerdict } from "./contact";
import { emailConfig, resendSender, type EmailSender } from "./email";
import { absoluteUrl } from "./site";

// Saving contact messages, the rate limit and the admin's email. Messages are private:
// only the server reads them (the table is closed to the browser roles).

/**
 * The key for the rate-limit hash, made fresh each time the server starts. The hash only
 * has to match for the next day or so; a new key on each deploy means a stored hash can't
 * be tied to an IP address later, by anyone.
 */
const HASH_KEY = randomBytes(32);

/** A one-way fingerprint of the sender's IP address, for counting, never for finding them. */
export function senderHash(ip: string): string {
  return createHmac("sha256", HASH_KEY).update(ip).digest("base64url").slice(0, 32);
}

const MINUTE = 60_000;

/** May this sender send one more message now? */
export async function checkRate(hash: string, now = new Date()): Promise<RateVerdict> {
  const db = getDb().contactMessage;
  const since = (minutes: number) => new Date(now.getTime() - minutes * MINUTE);
  const [sender10Min, senderDay, everyoneHour] = await Promise.all([
    db.count({ where: { senderHash: hash, createdAt: { gte: since(10) } } }),
    db.count({ where: { senderHash: hash, createdAt: { gte: since(24 * 60) } } }),
    db.count({ where: { createdAt: { gte: since(60) } } }),
  ]);
  return rateVerdict({ sender10Min, senderDay, everyoneHour });
}

export async function saveContactMessage(msg: ContactInput, hash: string): Promise<string> {
  const row = await getDb().contactMessage.create({
    data: { ...msg, senderHash: hash },
    select: { id: true },
  });
  return row.id;
}

/**
 * Email the admin about a saved message (best effort: run it after the response). With
 * email not set up, the message waits in the database and the admin inbox.
 */
export async function notifyAdmin(
  id: string,
  msg: ContactInput,
  sender?: EmailSender,
): Promise<void> {
  const config = emailConfig();
  if (!config.enabled) {
    console.info(`Contact message ${id} saved; no email sent (${config.reason}).`);
    return;
  }
  const { subject, text } = notificationEmail(msg, {
    everyDollar: absoluteUrl(
      msg.transactionNumber ? `/every-dollar#entry-${msg.transactionNumber}` : "/every-dollar",
    ),
  });
  try {
    await (sender ?? resendSender(config.apiKey)).send(
      { to: config.adminTo, subject, text, replyTo: msg.email },
      config.from,
    );
    await getDb().contactMessage.update({ where: { id }, data: { notifiedAt: new Date() } });
  } catch (error) {
    console.error(`Contact message ${id} saved, but the email to the admin failed`, error);
  }
}
