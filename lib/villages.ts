/**
 * Village pages (plan, section 9): one page each for Colihaut, Dublanc (with Syndicate)
 * and Bioche. This module holds the pure rules: the page paths, the frontmatter check for
 * content/villages/<village>.mdx (needs people raised, local groups) and the SQL that
 * dates a village page from its own public data.
 */

import { asDay, isDay, parseFlag, text } from "./content";
import type { Village } from "./places";
import { VILLAGES } from "./projects";

export { VILLAGES };

export function isVillage(value: string): value is Village {
  return (VILLAGES as readonly string[]).includes(value);
}

export const VILLAGES_HREF = "/villages";

export function villagePath(village: Village): string {
  return `${VILLAGES_HREF}/${village}`;
}

/** The manifesto's one line about each community ("Our four communities"). */
export const VILLAGE_TAGLINES: Record<Village, string> = {
  colihaut: "A proud fishing village with beauty in its hills and strength in its people.",
  dublanc:
    "A village of fishers and sportsmen by the sea, and a growing farming community in the hills above it.",
  bioche: "Small in size, big in heart. The village where I was raised.",
};

/** The page's name: Dublanc's always includes Syndicate. */
export const VILLAGE_PAGE_NAMES: Record<Village, string> = {
  colihaut: "Colihaut",
  dublanc: "Dublanc and Syndicate",
  bioche: "Bioche",
};

/** Kinds of local group, in the order they are listed. */
export const GROUP_KINDS = ["council", "cooperative", "club", "church", "school", "other"] as const;
export type GroupKind = (typeof GROUP_KINDS)[number];

export const GROUP_KIND_LABELS: Record<GroupKind, string> = {
  council: "Village council",
  cooperative: "Cooperative",
  club: "Club",
  church: "Church",
  school: "School",
  other: "Group",
};

/** An organisation: always named (CLAUDE.md, privacy). Never a private person's phone. */
export type LocalGroup = { name: string; kind: GroupKind; about: string | null };

/** Something people raised about the village, in their own words, with where it was said. */
export type VillageNeed = {
  said: string;
  source: string;
  /** Inside Dublanc: a Syndicate need. */
  syndicate: boolean;
  /** Linking this need to this village is still to be checked by Danphil. */
  confirm: boolean;
};

export type VillageMeta = {
  village: Village;
  description: string;
  lastUpdated: string;
  sample: boolean;
  draft: boolean;
  needs: VillageNeed[];
  groups: LocalGroup[];
};

function list(value: unknown, field: string, where: string): unknown[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) throw new Error(`${where}: "${field}" must be a list`);
  return value;
}

function record(value: unknown, field: string, where: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${where}: each "${field}" entry must have named fields`);
  }
  return value as Record<string, unknown>;
}

function optionalText(value: unknown, field: string, where: string): string | null {
  if (value === undefined || value === null) return null;
  return text(value, field, where);
}

/** Frontmatter for content/villages/<village>.mdx. A mistake fails the build. */
export function parseVillageFrontmatter(village: Village, raw: unknown): VillageMeta {
  const where = `content/villages/${village}.mdx`;
  if (!raw || typeof raw !== "object") throw new Error(`${where}: frontmatter is missing`);
  const fm = raw as Record<string, unknown>;
  if (fm.village !== village) throw new Error(`${where}: "village" must be ${village}`);
  const lastUpdated = asDay(fm.last_updated);
  if (!isDay(lastUpdated)) {
    throw new Error(`${where}: "last_updated" must be a day like 2026-12-22`);
  }

  const needs = list(fm.needs, "needs", where).map((n) => {
    const r = record(n, "needs", where);
    const syndicate = parseFlag(r.syndicate, "syndicate", where);
    if (syndicate && village !== "dublanc") {
      throw new Error(`${where}: only Dublanc's page has Syndicate needs`);
    }
    return {
      said: text(r.said, "said", where),
      source: text(r.source, "source", where),
      syndicate,
      confirm: parseFlag(r.confirm, "confirm", where),
    };
  });

  const groups = list(fm.groups, "groups", where).map((g) => {
    const r = record(g, "groups", where);
    const kind = r.kind;
    if (typeof kind !== "string" || !(GROUP_KINDS as readonly string[]).includes(kind)) {
      throw new Error(`${where}: a group's "kind" must be one of ${GROUP_KINDS.join(", ")}`);
    }
    return {
      name: text(r.name, "name", where),
      kind: kind as GroupKind,
      about: optionalText(r.about, "about", where),
    };
  });

  return {
    village,
    description: text(fm.description, "description", where),
    lastUpdated,
    sample: parseFlag(fm.sample, "sample", where),
    draft: parseFlag(fm.draft, "draft", where),
    needs,
    groups: [...groups].sort(
      (a, b) =>
        GROUP_KINDS.indexOf(a.kind) - GROUP_KINDS.indexOf(b.kind) || a.name.localeCompare(b.name),
    ),
  };
}

/**
 * The newest public change to anything a village page shows ($1 = the village): its
 * projects and their milestones, advocacy, approved money and public photos, its approved
 * events, published posts tagged with it or about one of its projects, and its promises
 * (and the whole constituency's). Private or
 * unapproved rows never count.
 */
export const VILLAGE_LATEST_CHANGE_SQL = `
WITH vp AS (SELECT id, updated_at FROM projects WHERE $1::village = ANY (villages))
SELECT GREATEST(
  (SELECT max(updated_at) FROM vp),
  (SELECT max(m.updated_at) FROM milestones m JOIN vp ON vp.id = m.project_id),
  (SELECT max(a.created_at) FROM advocacy_actions a JOIN vp ON vp.id = a.project_id),
  (SELECT max(t.approved_at) FROM transactions t JOIN vp ON vp.id = t.project_id
     WHERE t.status = 'approved'),
  (SELECT max(d.updated_at) FROM documents d JOIN vp ON vp.id = d.project_id
     WHERE d.kind = 'photo' AND d.is_public),
  (SELECT max(updated_at) FROM events WHERE approved AND village = $1::village),
  (SELECT max(u.updated_at) FROM updates u
     WHERE u.status = 'published'
       AND ($1::village = ANY (u.villages) OR u.project_id IN (SELECT id FROM vp))),
  (SELECT max(p.updated_at) FROM promises p
     WHERE $1::village = ANY (p.villages) OR cardinality(p.villages) = 0),
  (SELECT max(i.updated_at) FROM issues i WHERE i.published AND i.village = $1::village)
) AS latest`;
