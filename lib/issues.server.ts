import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "./db";
import type { IssueKind, IssueStatus } from "./issues";
import { sortIssues } from "./issues";
import type { Village } from "./places";
import { PUBLIC_DATA_TAG } from "./public-data";

// The public Issues list (Prompt 7.5): published reports only, and never who reported them
// (the select below names every column that may leave the server).

export type PublicIssue = {
  id: string;
  number: number;
  kind: IssueKind;
  village: Village;
  place: string;
  description: string;
  status: IssueStatus;
  statusNote: string | null;
  statusChangedAt: Date;
  publishedAt: Date;
  /** Shown only when staff ticked the photo (served by /files/issues/<id>). */
  hasPhoto: boolean;
  project: { slug: string; name: string } | null;
  isSample: boolean;
};

/**
 * Every published report, in the list's order (still to be dealt with first). One cached
 * list serves /issues and the village pages. Call only after `await connection()`.
 */
export async function getPublicIssues(): Promise<PublicIssue[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(PUBLIC_DATA_TAG);
  const rows = await getDb().issue.findMany({
    where: { published: true },
    select: {
      id: true,
      number: true,
      kind: true,
      village: true,
      place: true,
      description: true,
      status: true,
      statusNote: true,
      statusChangedAt: true,
      publishedAt: true,
      photoPublic: true,
      isSample: true,
      project: { select: { slug: true, name: true } },
    },
  });
  return sortIssues(
    rows.map(({ photoPublic, publishedAt, ...i }) => ({
      ...i,
      publishedAt: publishedAt ?? i.statusChangedAt,
      hasPhoto: photoPublic,
    })),
  );
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A report's photo, only while the report is published and staff have ticked the photo. */
export async function findPublicIssuePhoto(id: string): Promise<string | null> {
  if (!UUID.test(id)) return null;
  const row = await getDb().issue.findFirst({
    where: { id, published: true, photoPublic: true, photoPath: { not: null } },
    select: { photoPath: true },
  });
  return row?.photoPath ?? null;
}
