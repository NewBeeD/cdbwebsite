import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { dbDay } from "./dates";
import { getDb } from "./db";
import { HOME_STATUS_ORDER, pickHomeProjects } from "./home";
import { summariseMoney, type MoneySummary } from "./ledger";
import { newestDate } from "./last-updated";
import { PUBLIC_DATA_TAG } from "./public-data";
import type { DbProjectStatus, Village } from "./places";
import { publicPhotoWhere, type PublicPhoto } from "./public-photos";

// The home page's reads. Each is cached for about a minute and dropped at once by
// revalidateTag(PUBLIC_DATA_TAG), so a rush of WhatsApp visitors doesn't each hit the
// database. Only public data: approved money, approved events, published updates.
// Call these only after `await connection()`: they must never run at build time.

export type HomeProject = {
  slug: string;
  name: string;
  villages: Village[];
  place: string | null;
  status: DbProjectStatus;
  holdReason: string | null;
  summary: string;
  isSample: boolean;
  /** Dates as "YYYY-MM-DD" (see dbDay). */
  milestones: { title: string; done: boolean; weight: number | null; doneOn: string | null }[];
  actions: { title: string; date: string }[];
};

export async function getHomeProjects(): Promise<HomeProject[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(PUBLIC_DATA_TAG);
  const rows = await getDb().project.findMany({
    where: { status: { in: [...HOME_STATUS_ORDER] }, bucket: { not: "fund" } },
    select: {
      slug: true,
      name: true,
      villages: true,
      place: true,
      status: true,
      holdReason: true,
      summary: true,
      bucket: true,
      isSample: true,
      updatedAt: true,
      milestones: {
        orderBy: { position: "asc" },
        select: { title: true, done: true, weight: true, doneOn: true, updatedAt: true },
      },
      advocacyActions: {
        orderBy: { takenOn: "desc" },
        select: { summary: true, takenOn: true, createdAt: true },
      },
    },
  });

  const withActivity = rows.map((r) => ({
    ...r,
    lastActivity:
      newestDate(
        r.updatedAt,
        ...r.milestones.map((m) => m.updatedAt),
        ...r.advocacyActions.map((a) => a.createdAt),
      ) ?? r.updatedAt,
  }));

  return pickHomeProjects(withActivity).map((r) => ({
    slug: r.slug,
    name: r.name,
    villages: r.villages,
    place: r.place,
    status: r.status,
    holdReason: r.holdReason,
    summary: r.summary,
    isSample: r.isSample,
    milestones: r.milestones.map(({ title, done, weight, doneOn }) => ({
      title,
      done,
      weight,
      doneOn: doneOn ? dbDay(doneOn) : null,
    })),
    actions: r.advocacyActions.map((a) => ({ title: a.summary, date: dbDay(a.takenOn) })),
  }));
}

export type HomeMoney = MoneySummary & {
  /** Newest month checked against the bank, per account shown on the home page. */
  reconciled: { bucket: "campaign" | "restricted"; month: Date }[];
  hasSample: boolean;
  /** Campaign and project-gift projects marked Completed (the Fund's are left out too). */
  projectsDone: number;
  projectsDoneSample: boolean;
  /**
   * The Fund's own books, read alongside but kept apart: shown on a line of their own and
   * never added to the figures above.
   */
  fund: MoneySummary;
};

/**
 * Raised, Spent and Balance for the campaign's books: campaign money plus gifts given for
 * named projects. The Fund is left out of those totals on purpose; its own figures come
 * back separately in `fund`.
 */
export async function getHomeMoney(): Promise<HomeMoney> {
  "use cache";
  cacheLife("minutes");
  cacheTag(PUBLIC_DATA_TAG);
  const db = getDb();
  const buckets = ["campaign", "restricted"] as const;
  const [groups, sample, reconciled, done, doneSample] = await Promise.all([
    // One read for all three books, split by bucket below.
    db.transaction.groupBy({
      by: ["bucket", "direction", "method"],
      where: { status: "approved" },
      _sum: { amountCents: true, feesCents: true },
    }),
    // Any sample entry in the box, the Fund's line included, labels the box as sample data.
    db.transaction.count({ where: { status: "approved", isSample: true } }),
    Promise.all(
      buckets.map((bucket) =>
        db.reconciliation.findFirst({
          where: { bucket },
          orderBy: { month: "desc" },
          select: { bucket: true, month: true },
        }),
      ),
    ),
    db.project.count({ where: { status: "completed", bucket: { not: "fund" } } }),
    db.project.count({ where: { status: "completed", bucket: { not: "fund" }, isSample: true } }),
  ]);

  const summarise = (inBooks: (bucket: string) => boolean) =>
    summariseMoney(
      groups
        .filter((g) => inBooks(g.bucket))
        .map((g) => ({
          direction: g.direction,
          method: g.method,
          amountCents: g._sum.amountCents ?? 0,
          feesCents: g._sum.feesCents ?? 0,
        })),
    );

  return {
    ...summarise((b) => (buckets as readonly string[]).includes(b)),
    fund: summarise((b) => b === "fund"),
    reconciled: reconciled.flatMap((r) =>
      r ? [{ bucket: r.bucket as "campaign" | "restricted", month: r.month }] : [],
    ),
    hasSample: sample > 0,
    projectsDone: done,
    projectsDoneSample: doneSample > 0,
  };
}

export type HomeEvent = {
  slug: string;
  title: string;
  description: string | null;
  startsAt: Date;
  endsAt: Date | null;
  place: string;
  village: Village | null;
  audience: string | null;
  isFree: boolean;
  dateToConfirm: boolean;
  isSample: boolean;
};

/** The next few approved events (the page picks the first one still ahead). */
export async function getUpcomingEvents(): Promise<HomeEvent[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(PUBLIC_DATA_TAG);
  return getDb().event.findMany({
    where: { approved: true, startsAt: { gte: new Date() } },
    orderBy: { startsAt: "asc" },
    take: 3,
    select: {
      slug: true,
      title: true,
      description: true,
      startsAt: true,
      endsAt: true,
      place: true,
      village: true,
      audience: true,
      isFree: true,
      dateToConfirm: true,
      isSample: true,
    },
  });
}

export type HomeUpdate = {
  slug: string;
  title: string;
  body: string;
  publishedAt: Date;
  isSample: boolean;
  hasVideo: boolean;
  project: { slug: string; name: string } | null;
  photos: PublicPhoto[];
};

export async function getLatestUpdate(): Promise<HomeUpdate | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(PUBLIC_DATA_TAG);
  const row = await getDb().update.findFirst({
    where: { status: "published", publishedAt: { not: null } },
    orderBy: { publishedAt: "desc" },
    select: {
      slug: true,
      title: true,
      body: true,
      publishedAt: true,
      isSample: true,
      videoUrl: true,
      project: { select: { slug: true, name: true } },
      photos: {
        where: publicPhotoWhere(),
        orderBy: { createdAt: "asc" },
        select: { id: true, caption: true },
      },
    },
  });
  if (!row?.publishedAt) return null;
  const { videoUrl, ...rest } = row;
  return { ...rest, publishedAt: row.publishedAt, hasVideo: videoUrl !== null };
}

/** One approved event by its slug, for "Add to calendar". */
export async function getPublicEvent(slug: string): Promise<HomeEvent | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(PUBLIC_DATA_TAG);
  return getDb().event.findFirst({
    where: { slug, approved: true },
    select: {
      slug: true,
      title: true,
      description: true,
      startsAt: true,
      endsAt: true,
      place: true,
      village: true,
      audience: true,
      isFree: true,
      dateToConfirm: true,
      isSample: true,
    },
  });
}
