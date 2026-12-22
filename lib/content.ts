/**
 * Written pages kept as MDX in content/ (About, the manifesto, later the policies).
 * Each file starts with YAML frontmatter, which the MDX build turns into a named
 * `frontmatter` export. These checks run in the page modules (so a bad file fails the
 * build) and in the unit tests (which read the raw files).
 */

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A real calendar day written "YYYY-MM-DD". */
export function isDay(value: unknown): value is string {
  if (typeof value !== "string" || !DAY.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** YAML reads an unquoted 2026-12-22 as a Date; take that back to a plain day. */
export function asDay(value: unknown): unknown {
  return value instanceof Date && !Number.isNaN(value.getTime())
    ? value.toISOString().slice(0, 10)
    : value;
}

/** Non-empty text, trimmed. */
export function text(value: unknown, field: string, where: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${where}: "${field}" must be some text`);
  }
  return value.trim();
}

/**
 * A true/false flag; missing means false. `sample: true` marks SAMPLE wording (not real);
 * `draft: true` marks real words that may still change (e.g. the draft manifesto).
 */
export function parseFlag(value: unknown, field: string, where: string): boolean {
  if (value === undefined) return false;
  if (typeof value !== "boolean") throw new Error(`${where}: "${field}" must be true or false`);
  return value;
}

export type PageMeta = {
  title: string;
  description: string;
  /** "YYYY-MM-DD": when the page's words last changed. */
  lastUpdated: string;
  sample: boolean;
  draft: boolean;
};

/** Frontmatter for a single written page: title, description, last_updated, sample, draft. */
export function parsePageFrontmatter(file: string, raw: unknown): PageMeta {
  const where = `content/${file}`;
  if (!raw || typeof raw !== "object") throw new Error(`${where}: frontmatter is missing`);
  const fm = raw as Record<string, unknown>;
  const lastUpdated = asDay(fm.last_updated);
  if (!isDay(lastUpdated)) {
    throw new Error(`${where}: "last_updated" must be a day like 2026-12-22`);
  }
  return {
    title: text(fm.title, "title", where),
    description: text(fm.description, "description", where),
    lastUpdated,
    sample: parseFlag(fm.sample, "sample", where),
    draft: parseFlag(fm.draft, "draft", where),
  };
}
