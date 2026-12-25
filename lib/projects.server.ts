import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { ProjectCardData } from "@/components/projects/ProjectCard";
import { dbDay } from "./dates";
import { getDb } from "./db";
import { newestDate } from "./last-updated";
import type { MoneyGroup } from "./ledger";
import type { DbProjectStatus, Village } from "./places";
import { byStatusThenName, projectMoney, type ProjectMoney } from "./projects";
import { PUBLIC_DATA_TAG } from "./public-data";
import { publicPhotoWhere, type PublicPhoto } from "./public-photos";

// The project tracker's reads (plan, section 4). Public data only: approved money,
// published updates, approved public photos whose people agreed, thank-yous by name only
// while the name consent stands. Cached for about a minute and dropped by
// revalidateTag(PUBLIC_DATA_TAG). Call only after `await connection()`.

type Bucket = "campaign" | "fund" | "restricted";

/** Today in Dominica as a DATE value (UTC midnight), to compare with DATE columns. */
function todayInDominica(): Date {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Dominica" }).format(new Date());
  return new Date(`${day}T00:00:00Z`);
}

/** A consent that is in force today: given, and not (yet) withdrawn. */
function activeConsent(purpose: "name" | "photo") {
  const today = todayInDominica();
  return {
    purpose,
    givenOn: { lte: today },
    OR: [{ withdrawnOn: null }, { withdrawnOn: { gt: today } }],
  };
}

const cardSelect = {
  slug: true,
  name: true,
  villages: true,
  place: true,
  planSlug: true,
  status: true,
  holdReason: true,
  summary: true,
  bucket: true,
  budgetCents: true,
  isSample: true,
  milestones: {
    orderBy: { position: "asc" },
    select: { title: true, done: true, weight: true, doneOn: true },
  },
  advocacyActions: {
    orderBy: { takenOn: "desc" },
    select: { summary: true, takenOn: true },
  },
} as const;

type CardRow = {
  slug: string;
  name: string;
  villages: Village[];
  place: string | null;
  status: DbProjectStatus;
  holdReason: string | null;
  summary: string;
  isSample: boolean;
  milestones: { title: string; done: boolean; weight: number | null; doneOn: Date | null }[];
  advocacyActions: { summary: string; takenOn: Date }[];
};

function toCard(r: CardRow): ProjectCardData {
  return {
    slug: r.slug,
    name: r.name,
    villages: r.villages,
    place: r.place,
    status: r.status,
    holdReason: r.holdReason,
    summary: r.summary,
    isSample: r.isSample,
    milestones: r.milestones.map((m) => ({
      title: m.title,
      done: m.done,
      weight: m.weight,
      doneOn: m.doneOn ? dbDay(m.doneOn) : null,
    })),
    actions: r.advocacyActions.map((a) => ({ title: a.summary, date: dbDay(a.takenOn) })),
  };
}

export type TrackerProject = ProjectCardData & {
  planSlug: string | null;
  bucket: Bucket;
  money: { raisedCents: number; budgetCents: number | null };
};

/** Every project for the tracker list, live work first, with raised-of-budget. */
export async function getTrackerProjects(): Promise<TrackerProject[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(PUBLIC_DATA_TAG);
  const db = getDb();
  const [rows, groups] = await Promise.all([
    db.project.findMany({ select: { ...cardSelect, id: true } }),
    db.transaction.groupBy({
      by: ["projectId", "direction", "method"],
      where: { status: "approved", projectId: { not: null } },
      _sum: { amountCents: true, feesCents: true },
    }),
  ]);

  const byProject = new Map<string, MoneyGroup[]>();
  for (const g of groups) {
    if (!g.projectId) continue;
    const list = byProject.get(g.projectId) ?? [];
    list.push({
      direction: g.direction,
      method: g.method,
      amountCents: g._sum.amountCents ?? 0,
      feesCents: g._sum.feesCents ?? 0,
    });
    byProject.set(g.projectId, list);
  }

  return [...rows].sort(byStatusThenName).map((r) => ({
    ...toCard(r),
    planSlug: r.planSlug,
    bucket: r.bucket,
    money: {
      raisedCents: projectMoney(byProject.get(r.id) ?? [], r.budgetCents).raisedCents,
      budgetCents: r.budgetCents,
    },
  }));
}

export type ProjectPage = ProjectCardData & {
  planSlug: string | null;
  bucket: Bucket;
  problem: string | null;
  beneficiaries: string | null;
  /** "YYYY-MM-DD" dates (see dbDay). */
  startOn: string | null;
  expectedFinishOn: string | null;
  finishedOn: string | null;
  money: ProjectMoney & { entries: number };
  advocacy: {
    id: string;
    takenOn: string;
    type: "letter" | "meeting" | "petition" | "follow_up";
    sentTo: string;
    summary: string;
    response: string | null;
    responseOn: string | null;
    /** A public copy of the letter, if there is one. */
    attachment: { id: string; title: string } | null;
  }[];
  partners: { name: string; kind: string; contribution: string | null; isSample: boolean }[];
  volunteerDays: {
    id: string;
    workedOn: string;
    peopleCount: number;
    hours: number;
    activity: string;
  }[];
  /** Only people whose name consent stands today. */
  thanks: { name: string; note: string | null }[];
  problems: {
    id: string;
    notedOn: string;
    summary: string;
    impact: string | null;
    resolvedOn: string | null;
    resolution: string | null;
  }[];
  photos: {
    id: string;
    title: string;
    caption: string | null;
    stage: "before" | "during" | "after" | null;
    takenOn: string | null;
  }[];
  updates: {
    slug: string;
    title: string;
    body: string;
    publishedAt: Date;
    isSample: boolean;
    hasVideo: boolean;
    photos: PublicPhoto[];
  }[];
  /** The newest public change to anything on this project's page. */
  lastChanged: Date;
};

/** Everything public about one project, or null if there's no such project. */
export async function getProjectPage(slug: string): Promise<ProjectPage | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(PUBLIC_DATA_TAG);
  const db = getDb();
  const row = await db.project.findUnique({
    where: { slug },
    select: {
      ...cardSelect,
      id: true,
      problem: true,
      beneficiaries: true,
      startOn: true,
      expectedFinishOn: true,
      finishedOn: true,
      updatedAt: true,
      milestones: {
        orderBy: { position: "asc" },
        select: { title: true, done: true, weight: true, doneOn: true, updatedAt: true },
      },
      advocacyActions: {
        orderBy: { takenOn: "desc" },
        select: {
          id: true,
          takenOn: true,
          type: true,
          sentTo: true,
          summary: true,
          response: true,
          responseOn: true,
          createdAt: true,
          attachment: { select: { id: true, title: true, isPublic: true } },
        },
      },
      partners: {
        orderBy: { position: "asc" },
        select: { name: true, kind: true, contribution: true, isSample: true, updatedAt: true },
      },
      volunteerDays: {
        orderBy: { workedOn: "desc" },
        select: {
          id: true,
          workedOn: true,
          peopleCount: true,
          hours: true,
          activity: true,
          updatedAt: true,
        },
      },
      volunteerThanks: {
        where: { consent: activeConsent("name") },
        orderBy: { createdAt: "asc" },
        select: { note: true, updatedAt: true, consent: { select: { subjectName: true } } },
      },
      problems: {
        orderBy: { notedOn: "desc" },
        select: {
          id: true,
          notedOn: true,
          summary: true,
          impact: true,
          resolvedOn: true,
          resolution: true,
          updatedAt: true,
        },
      },
      documents: {
        where: {
          kind: "photo",
          isPublic: true,
          OR: [{ showsPeople: false }, { photoConsent: activeConsent("photo") }],
        },
        orderBy: [{ takenOn: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          title: true,
          caption: true,
          photoStage: true,
          takenOn: true,
          updatedAt: true,
        },
      },
      updates: {
        where: { status: "published", publishedAt: { not: null } },
        orderBy: { publishedAt: "desc" },
        select: {
          slug: true,
          title: true,
          body: true,
          publishedAt: true,
          isSample: true,
          videoUrl: true,
          updatedAt: true,
          photos: {
            where: publicPhotoWhere(),
            orderBy: { createdAt: "asc" },
            select: { id: true, caption: true, updatedAt: true },
          },
        },
      },
    },
  });
  if (!row) return null;

  const [groups, money] = await Promise.all([
    db.transaction.groupBy({
      by: ["direction", "method"],
      where: { status: "approved", projectId: row.id },
      _sum: { amountCents: true, feesCents: true },
    }),
    db.transaction.aggregate({
      where: { status: "approved", projectId: row.id },
      _max: { approvedAt: true },
      _count: true,
    }),
  ]);

  const lastChanged =
    newestDate(
      row.updatedAt,
      ...row.milestones.map((m) => m.updatedAt),
      ...row.advocacyActions.map((a) => a.createdAt),
      ...row.partners.map((p) => p.updatedAt),
      ...row.volunteerDays.map((v) => v.updatedAt),
      ...row.volunteerThanks.map((t) => t.updatedAt),
      ...row.problems.map((p) => p.updatedAt),
      ...row.documents.map((d) => d.updatedAt),
      ...row.updates.flatMap((u) => [u.updatedAt, ...u.photos.map((p) => p.updatedAt)]),
      money._max.approvedAt,
    ) ?? row.updatedAt;

  const day = (d: Date | null) => (d ? dbDay(d) : null);

  return {
    ...toCard(row),
    planSlug: row.planSlug,
    bucket: row.bucket,
    problem: row.problem,
    beneficiaries: row.beneficiaries,
    startOn: day(row.startOn),
    expectedFinishOn: day(row.expectedFinishOn),
    finishedOn: day(row.finishedOn),
    money: {
      ...projectMoney(
        groups.map((g) => ({
          direction: g.direction,
          method: g.method,
          amountCents: g._sum.amountCents ?? 0,
          feesCents: g._sum.feesCents ?? 0,
        })),
        row.budgetCents,
      ),
      entries: money._count,
    },
    advocacy: row.advocacyActions.map((a) => ({
      id: a.id,
      takenOn: dbDay(a.takenOn),
      type: a.type,
      sentTo: a.sentTo,
      summary: a.summary,
      response: a.response,
      responseOn: day(a.responseOn),
      attachment: a.attachment?.isPublic
        ? { id: a.attachment.id, title: a.attachment.title }
        : null,
    })),
    partners: row.partners.map(({ name, kind, contribution, isSample }) => ({
      name,
      kind,
      contribution,
      isSample,
    })),
    volunteerDays: row.volunteerDays.map((v) => ({
      id: v.id,
      workedOn: dbDay(v.workedOn),
      peopleCount: v.peopleCount,
      hours: v.hours.toNumber(),
      activity: v.activity,
    })),
    thanks: row.volunteerThanks.map((t) => ({ name: t.consent.subjectName, note: t.note })),
    problems: row.problems.map((p) => ({
      id: p.id,
      notedOn: dbDay(p.notedOn),
      summary: p.summary,
      impact: p.impact,
      resolvedOn: day(p.resolvedOn),
      resolution: p.resolution,
    })),
    photos: row.documents.map((d) => ({
      id: d.id,
      title: d.title,
      caption: d.caption,
      stage: d.photoStage,
      takenOn: day(d.takenOn),
    })),
    updates: row.updates.flatMap((u) =>
      u.publishedAt
        ? [
            {
              slug: u.slug,
              title: u.title,
              body: u.body,
              publishedAt: u.publishedAt,
              isSample: u.isSample,
              hasVideo: u.videoUrl !== null,
              photos: u.photos.map((p) => ({ id: p.id, caption: p.caption })),
            },
          ]
        : [],
    ),
    lastChanged,
  };
}

/** Just enough for the project page's title and link preview. */
export async function getProjectMeta(
  slug: string,
): Promise<{ name: string; summary: string } | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(PUBLIC_DATA_TAG);
  return getDb().project.findUnique({ where: { slug }, select: { name: true, summary: true } });
}
