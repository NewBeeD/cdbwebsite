import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cacheLife, cacheTag } from "next/cache";
import type { Prisma } from "./generated/prisma/client";
import { rateVerdict, type RateVerdict } from "./contact";
import { getDb, withActor } from "./db";
import { emailConfig, resendSender, type EmailSender } from "./email";
import type { Village } from "./places";
import { PUBLIC_DATA_TAG } from "./public-data";
import { publicPhotoWhere, type PublicPhoto } from "./public-photos";
import {
  confirmationEmail,
  NEWS_PAGE_SIZE,
  SIGNUP_RATE_LIMITS,
  SUBSCRIPTION_PATH,
  type NewsFilters,
  type SignupChannel,
  type SignupInput,
} from "./news";
import { absoluteUrl } from "./site";

// News reads (public, cached for about a minute, dropped by revalidateTag(PUBLIC_DATA_TAG))
// and the sign-up list (private: server-only, never cached, never public). Call the public
// reads only after `await connection()`.

// ---------------------------------------------------------------------------
// Public reads
// ---------------------------------------------------------------------------

export type NewsListItem = {
  slug: string;
  title: string;
  body: string;
  publishedAt: Date;
  isSample: boolean;
  villages: Village[];
  hasVideo: boolean;
  photoCount: number;
  project: { slug: string; name: string } | null;
};

export type NewsPost = Omit<NewsListItem, "hasVideo" | "photoCount"> & {
  videoUrl: string | null;
  photos: PublicPhoto[];
  updatedAt: Date;
};

export type NewsProjectOption = { slug: string; name: string; count: number };

const PUBLISHED = { status: "published", publishedAt: { not: null } } as const;

/** A village's posts are tagged with it or about one of its projects (as on its page). */
function newsWhere(f: NewsFilters): Prisma.UpdateWhereInput {
  return {
    ...PUBLISHED,
    ...(f.village
      ? { OR: [{ villages: { has: f.village } }, { project: { villages: { has: f.village } } }] }
      : {}),
    ...(f.project ? { project: { slug: f.project } } : {}),
  };
}

/** One page of the list (newest first), the number of posts that match, and the filter's project. */
export async function getNewsPage(f: NewsFilters): Promise<{
  posts: NewsListItem[];
  total: number;
  project: { slug: string; name: string } | null;
}> {
  "use cache";
  cacheLife("minutes");
  cacheTag(PUBLIC_DATA_TAG);
  const db = getDb();
  const where = newsWhere(f);
  const page = f.page ?? 1;
  const [rows, total, project] = await Promise.all([
    db.update.findMany({
      where,
      orderBy: [{ publishedAt: "desc" }, { id: "asc" }],
      skip: (page - 1) * NEWS_PAGE_SIZE,
      take: NEWS_PAGE_SIZE,
      select: {
        slug: true,
        title: true,
        body: true,
        publishedAt: true,
        isSample: true,
        villages: true,
        videoUrl: true,
        project: { select: { slug: true, name: true } },
        _count: { select: { photos: { where: publicPhotoWhere() } } },
      },
    }),
    db.update.count({ where }),
    f.project
      ? db.project.findUnique({ where: { slug: f.project }, select: { slug: true, name: true } })
      : null,
  ]);
  return {
    total,
    project,
    posts: rows.flatMap((r) =>
      r.publishedAt
        ? [
            {
              slug: r.slug,
              title: r.title,
              body: r.body,
              publishedAt: r.publishedAt,
              isSample: r.isSample,
              villages: r.villages,
              hasVideo: r.videoUrl !== null,
              photoCount: r._count.photos,
              project: r.project,
            },
          ]
        : [],
    ),
  };
}

/** Projects that have published posts, for the list's project filter. */
export async function getNewsProjects(): Promise<NewsProjectOption[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(PUBLIC_DATA_TAG);
  const rows = await getDb().project.findMany({
    where: { updates: { some: PUBLISHED } },
    orderBy: { name: "asc" },
    select: { slug: true, name: true, _count: { select: { updates: { where: PUBLISHED } } } },
  });
  return rows.map((r) => ({ slug: r.slug, name: r.name, count: r._count.updates }));
}

/** One published post, or null (a draft is not found). */
export async function getNewsPost(slug: string): Promise<NewsPost | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(PUBLIC_DATA_TAG);
  const row = await getDb().update.findFirst({
    where: { slug, ...PUBLISHED },
    select: {
      slug: true,
      title: true,
      body: true,
      publishedAt: true,
      updatedAt: true,
      isSample: true,
      villages: true,
      videoUrl: true,
      project: { select: { slug: true, name: true } },
      photos: {
        where: publicPhotoWhere(),
        orderBy: { createdAt: "asc" },
        select: { id: true, caption: true, updatedAt: true },
      },
    },
  });
  if (!row?.publishedAt) return null;
  const photoChange = row.photos.reduce(
    (max, p) => (p.updatedAt > max ? p.updatedAt : max),
    row.updatedAt,
  );
  return {
    ...row,
    publishedAt: row.publishedAt,
    updatedAt: photoChange,
    photos: row.photos.map((p) => ({ id: p.id, caption: p.caption })),
  };
}

// ---------------------------------------------------------------------------
// Sign-up (private)
// ---------------------------------------------------------------------------

/** The secret for a sign-up's links, and the hash that is stored instead of it. */
export function newToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: tokenHash(token) };
}

export function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

const MINUTE = 60_000;

/** May this sender sign up once more now? */
export async function checkSignupRate(hash: string, now = new Date()): Promise<RateVerdict> {
  const db = getDb().subscriber;
  const since = (minutes: number) => new Date(now.getTime() - minutes * MINUTE);
  const [sender10Min, senderDay, everyoneHour] = await Promise.all([
    db.count({ where: { senderHash: hash, createdAt: { gte: since(10) } } }),
    db.count({ where: { senderHash: hash, createdAt: { gte: since(24 * 60) } } }),
    db.count({ where: { createdAt: { gte: since(60) } } }),
  ]);
  return rateVerdict({ sender10Min, senderDay, everyoneHour }, SIGNUP_RATE_LIMITS);
}

/**
 * Save a sign-up. Someone already on the list stays as they are ("kept"), and the reply is
 * the same either way, so the form never tells a stranger who is signed up. A stopped
 * sign-up, or an email never confirmed, is replaced by the new one with its new consent.
 * Returns the link secret for a new email sign-up (to send the confirmation).
 */
export async function saveSignup(
  input: SignupInput,
  senderHash: string,
): Promise<{ result: "new" | "kept"; token: string | null }> {
  return getDb().$transaction(async (tx) => {
    const existing = await tx.subscriber.findUnique({
      where: { channel_contact: { channel: input.channel, contact: input.contact } },
      select: { id: true, confirmedAt: true, stoppedAt: true },
    });
    if (existing) {
      const replace =
        existing.stoppedAt !== null || (input.channel === "email" && existing.confirmedAt === null);
      if (!replace) return { result: "kept" as const, token: null };
      await tx.subscriber.delete({ where: { id: existing.id } });
    }
    const { token, hash } = newToken();
    await tx.subscriber.create({
      data: {
        channel: input.channel,
        contact: input.contact,
        name: input.name,
        village: input.village,
        consentText: input.consentText,
        tokenHash: hash,
        senderHash,
      },
    });
    return { result: "new" as const, token: input.channel === "email" ? token : null };
  });
}

export function subscriptionLinks(token: string): { confirm: string; stop: string } {
  const t = encodeURIComponent(token);
  return {
    confirm: absoluteUrl(`${SUBSCRIPTION_PATH}?token=${t}&do=confirm`),
    stop: absoluteUrl(`${SUBSCRIPTION_PATH}?token=${t}&do=stop`),
  };
}

/**
 * Email the confirmation link (best effort: run it after the response). With email not set
 * up, the sign-up waits unconfirmed and the admin sees it as "waiting".
 */
export async function sendConfirmation(
  to: string,
  token: string,
  sender?: EmailSender,
): Promise<void> {
  const config = emailConfig();
  if (!config.enabled) {
    console.info(`News sign-up saved; no confirmation email sent (${config.reason}).`);
    return;
  }
  const { subject, text } = confirmationEmail(subscriptionLinks(token));
  try {
    await (sender ?? resendSender(config.apiKey)).send({ to, subject, text }, config.from);
  } catch (error) {
    console.error("News sign-up saved, but the confirmation email failed", error);
  }
}

export type SubscriptionView = {
  channel: SignupChannel;
  /** The address or number with most of it hidden, so the link's owner knows it is theirs. */
  masked: string;
  confirmed: boolean;
  stopped: boolean;
};

/** "dan…@gmail.com", "+1 767 ••• ••00". */
export function maskContact(channel: SignupChannel, contact: string): string {
  if (channel === "email") {
    const [user = "", domain = ""] = contact.split("@");
    return `${user.slice(0, Math.min(3, Math.max(1, user.length - 1)))}…@${domain}`;
  }
  return `${contact.slice(0, -2).replace(/\d/g, "•").replace(/^\+•/, "+")}${contact.slice(-2)}`;
}

/** What a confirm or stop link is for, or null for an unknown (or deleted) sign-up. */
export async function findSubscription(token: string): Promise<SubscriptionView | null> {
  const row = await getDb().subscriber.findUnique({
    where: { tokenHash: tokenHash(token) },
    select: { channel: true, contact: true, confirmedAt: true, stoppedAt: true },
  });
  if (!row) return null;
  return {
    channel: row.channel,
    masked: maskContact(row.channel, row.contact),
    confirmed: row.confirmedAt !== null,
    stopped: row.stoppedAt !== null,
  };
}

/** Confirm an email sign-up from its link. Already confirmed or stopped: nothing changes. */
export async function confirmByToken(token: string): Promise<"confirmed" | "unknown" | "stopped"> {
  const db = getDb().subscriber;
  const row = await db.findUnique({
    where: { tokenHash: tokenHash(token) },
    select: { id: true, channel: true, confirmedAt: true, stoppedAt: true },
  });
  if (!row || row.channel !== "email") return "unknown";
  if (row.stoppedAt) return "stopped";
  if (!row.confirmedAt) {
    // The database stamps its own clock.
    await db.update({ where: { id: row.id }, data: { confirmedAt: new Date() } });
  }
  return "confirmed";
}

/** Stop a sign-up from its link. Already stopped: nothing changes. */
export async function stopByToken(token: string): Promise<"stopped" | "unknown"> {
  const db = getDb().subscriber;
  const row = await db.findUnique({
    where: { tokenHash: tokenHash(token) },
    select: { id: true, stoppedAt: true },
  });
  if (!row) return "unknown";
  if (!row.stoppedAt) await db.update({ where: { id: row.id }, data: { stoppedAt: new Date() } });
  return "stopped";
}

// ---------------------------------------------------------------------------
// Admin (admin only: /admin/subscribers)
// ---------------------------------------------------------------------------

export type SubscriberRow = {
  id: string;
  channel: SignupChannel;
  contact: string;
  name: string | null;
  village: Village | null;
  consentText: string;
  consentedAt: Date;
  confirmedAt: Date | null;
  stoppedAt: Date | null;
};

export const SUBSCRIBERS_SHOWN = 500;

export async function getSubscribers(): Promise<{ rows: SubscriberRow[]; total: number }> {
  const db = getDb().subscriber;
  const [rows, total] = await Promise.all([
    db.findMany({
      orderBy: [{ stoppedAt: { sort: "asc", nulls: "first" } }, { createdAt: "desc" }],
      take: SUBSCRIBERS_SHOWN,
      select: {
        id: true,
        channel: true,
        contact: true,
        name: true,
        village: true,
        consentText: true,
        consentedAt: true,
        confirmedAt: true,
        stoppedAt: true,
      },
    }),
    db.count(),
  ]);
  return { rows, total };
}

/** Who to send to: confirmed and not stopped, oldest first. */
export async function getSendList(channel: SignupChannel) {
  return getDb().subscriber.findMany({
    where: { channel, confirmedAt: { not: null }, stoppedAt: null },
    orderBy: { confirmedAt: "asc" },
    select: { contact: true, name: true, village: true, confirmedAt: true },
  });
}

/** The admin added this WhatsApp number to the broadcast list. */
export async function adminConfirmWhatsApp(actorId: string, id: string): Promise<void> {
  await withActor(actorId, async (tx) => {
    const row = await tx.subscriber.findUnique({
      where: { id },
      select: { channel: true, confirmedAt: true, stoppedAt: true },
    });
    if (!row || row.channel !== "whatsapp" || row.confirmedAt || row.stoppedAt) return;
    await tx.subscriber.update({ where: { id }, data: { confirmedAt: new Date() } });
  });
}

/** The person asked to stop (by WhatsApp "STOP", a call, or in person). */
export async function adminStop(actorId: string, id: string): Promise<void> {
  await withActor(actorId, async (tx) => {
    const row = await tx.subscriber.findUnique({ where: { id }, select: { stoppedAt: true } });
    if (!row || row.stoppedAt) return;
    await tx.subscriber.update({ where: { id }, data: { stoppedAt: new Date() } });
  });
}

/** A "forget me" request: the sign-up is deleted. */
export async function adminDelete(actorId: string, id: string): Promise<void> {
  await withActor(actorId, async (tx) => {
    await tx.subscriber.deleteMany({ where: { id } });
  });
}

/**
 * Stop by address or number (the general stop link in every news email). Says nothing
 * about whether it was on the list, so it can't be used to check who signed up.
 */
export async function stopByContact(channel: SignupChannel, contact: string): Promise<void> {
  const db = getDb().subscriber;
  const row = await db.findUnique({
    where: { channel_contact: { channel, contact } },
    select: { id: true, stoppedAt: true },
  });
  if (row && !row.stoppedAt) {
    await db.update({ where: { id: row.id }, data: { stoppedAt: new Date() } });
  }
}
