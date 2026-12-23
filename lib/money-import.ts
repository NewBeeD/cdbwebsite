/**
 * Spreadsheet import, the fallback for money kept in a spreadsheet before the site existed.
 * Each row of a CSV becomes a PENDING entry, checked by the same rules as the form
 * (parseEntry), so a second person still approves every one. Pure and unit-tested.
 */
import { parseEntry, type EntryFields, type EntryInput, type ParseContext } from "./money-entry";

export const IMPORT_MAX_ROWS = 500;
export const IMPORT_MAX_BYTES = 512 * 1024;

/** The columns, in template order, and the form field each one fills. */
export const IMPORT_COLUMNS = [
  ["date", "occurredOn", "2026-11-20"],
  ["direction", "direction", "in or out"],
  ["books", "bucket", "campaign, fund or restricted"],
  ["project", "project", "the project's web name (slug), e.g. bioche-court"],
  ["amount", "amount", "250.00 (in the currency below)"],
  ["currency", "currency", "XCD, USD, GBP, CAD or EUR (empty means XCD)"],
  ["rate", "fxRate", "EC$ per 1 unit of the currency, e.g. 2.70 (not for XCD)"],
  ["fees", "fees", "bank or payment fees in EC$"],
  ["method", "method", "cash, bank_transfer, online, cheque or in_kind"],
  [
    "category",
    "category",
    "money out: materials, labour, transport, equipment, events, admin, fees or other",
  ],
  ["description", "description", "what it was for"],
  [
    "donor_name",
    "donorName",
    "money in: the donor (kept private; matched to an existing donor by name)",
  ],
  ["donor_location", "donorLocation", "money in: local or diaspora"],
  ["donor_country", "donorCountry", "money in: two letters, e.g. DM, US, GB"],
  ["payee_type", "payeeKind", "money out: business, organisation, workers or individual"],
  ["payee_name", "payeeName", "money out: the business or group (or the person, kept private)"],
  ["workers", "workers", "money out to workers: how many"],
  ["days", "days", "money out to workers: days worked"],
] as const satisfies readonly (readonly [string, keyof EntryFields, string])[];

/** The template file: the header row and one SAMPLE row. */
export function importTemplateCsv(): string {
  const header = IMPORT_COLUMNS.map(([name]) => name).join(",");
  const sample = [
    "2026-11-20",
    "out",
    "campaign",
    "",
    "320.00",
    "XCD",
    "",
    "",
    "cash",
    "events",
    "SAMPLE Sound system hire for the town meeting",
    "",
    "",
    "",
    "business",
    "SAMPLE Sound Co.",
    "",
    "",
  ]
    .map(csvField)
    .join(",");
  return `${header}\r\n${sample}\r\n`;
}

function csvField(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/**
 * RFC 4180 CSV: commas, double quotes ("" inside quotes), CRLF or LF line ends, a UTF-8 BOM
 * from Excel. Semicolon files (some European Excel settings) are read too. Blank lines skip.
 */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  const sep = firstLine.split(";").length > firstLine.split(",").length ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
      continue;
    }
    if (c === '"' && field === "") quoted = true;
    else if (c === sep) {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      if (row.some((v) => v.trim() !== "")) rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  row.push(field);
  if (row.some((v) => v.trim() !== "")) rows.push(row);
  return rows;
}

export type ImportRow = {
  /** The line in the spreadsheet (the header is line 1). */
  line: number;
  fields: EntryFields;
  /** The donor named in the row, to match or add. */
  donorName: string | null;
  result: { ok: true; value: EntryInput } | { ok: false; errors: string[] };
};

export type ImportPreview =
  { ok: false; problem: string } | { ok: true; rows: ImportRow[]; valid: number; invalid: number };

const FIELD_FOR = new Map<string, keyof EntryFields>(
  IMPORT_COLUMNS.map(([name, field]) => [name, field]),
);

/** Read and check every row. Nothing is saved here. */
export function previewImport(text: string, ctx: ParseContext): ImportPreview {
  if (text.length > IMPORT_MAX_BYTES) {
    return {
      ok: false,
      problem: "That file is too big. Split it into files of 500 rows or fewer.",
    };
  }
  const table = parseCsv(text);
  if (table.length < 2) {
    return { ok: false, problem: "The file has no rows under the header. Use the template." };
  }
  const header = table[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
  const unknown = header.filter((h) => h && !FIELD_FOR.has(h));
  if (unknown.length) {
    return {
      ok: false,
      problem: `Unknown column${unknown.length > 1 ? "s" : ""}: ${unknown.join(", ")}. Use the template's headings.`,
    };
  }
  for (const needed of ["date", "direction", "books", "amount", "method", "description"]) {
    if (!header.includes(needed)) {
      return { ok: false, problem: `The "${needed}" column is missing. Use the template.` };
    }
  }
  const body = table.slice(1);
  if (body.length > IMPORT_MAX_ROWS) {
    return { ok: false, problem: `Import ${IMPORT_MAX_ROWS} rows or fewer at a time.` };
  }

  const rows = body.map((cells, i): ImportRow => {
    const fields: EntryFields = {};
    header.forEach((h, col) => {
      const field = FIELD_FOR.get(h);
      if (field) fields[field] = (cells[col] ?? "").trim();
    });
    // Lower-case the fixed choices, so "Out" or "Campaign" are fine.
    for (const k of [
      "direction",
      "bucket",
      "method",
      "category",
      "payeeKind",
      "donorLocation",
    ] as const) {
      if (fields[k]) fields[k] = fields[k]!.toLowerCase().replace(/[\s-]+/g, "_");
    }
    if (fields.currency) fields.currency = fields.currency.toUpperCase().replace("EC$", "XCD");
    const donorName = fields.donorName?.trim() || null;
    fields.donorChoice = donorName ? "new" : "none";

    const parsed = parseEntry(fields, ctx);
    return {
      line: i + 2,
      fields,
      donorName,
      result: parsed.ok
        ? { ok: true, value: parsed.value }
        : { ok: false, errors: Object.values(parsed.errors) },
    };
  });
  const valid = rows.filter((r) => r.result.ok).length;
  return { ok: true, rows, valid, invalid: rows.length - valid };
}
