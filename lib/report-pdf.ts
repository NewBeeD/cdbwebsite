/**
 * Draws the monthly report as PDFs with pdf-lib (no browser, no outside service):
 *   - renderFullReport: summary, a chart, every entry in and out, the bank checks and each
 *     project's progress, over as many A4 pages as it needs;
 *   - renderSummarySheet: ONE A4 page for village notice boards, large type, black on white.
 * The standard PDF fonts only cover Western European letters, so every string goes through
 * pdfText() first.
 */

import {
  PDFDocument,
  PageSizes,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
  type RGB,
} from "pdf-lib";
import { formatDate, formatShortDate } from "./dates";
import { brandColours } from "./design/tokens";
import {
  BUCKET_LABELS,
  METHOD_LABELS,
  formatMonth,
  originalAmountLabel,
  payeeLabel,
  type PublicEntry,
} from "./every-dollar";
import { KWEYOL } from "./kweyol";
import { formatEcCents } from "./money";
import { SITE } from "./site";
import { projectLine, reportTitle, type ReportData } from "./reports";

// ---------------------------------------------------------------------------
// Text the standard fonts can draw
// ---------------------------------------------------------------------------

/** Characters above Latin-1 that WinAnsi (the standard fonts' encoding) still has. */
const WINANSI_EXTRA = new Set("€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ");

const REPLACEMENTS: Record<string, string> = {
  "\u2212": "-", // minus sign
  "\u2248": "about ",
  "\u2713": "(done)",
  "\u2192": "->",
  "\u00a0": " ",
  "\u202f": " ",
  "\u2009": " ",
  "\n": " ",
  "\t": " ",
};

const isPlain = (c: number) => (c >= 0x20 && c < 0x7f) || (c >= 0xa0 && c <= 0xff);

/** The string with anything the standard fonts can't draw replaced (accents kept if possible). */
export function pdfText(s: string): string {
  let out = "";
  for (const ch of s.normalize("NFC")) {
    if (ch in REPLACEMENTS) {
      out += REPLACEMENTS[ch];
      continue;
    }
    const c = ch.codePointAt(0)!;
    if (isPlain(c) || WINANSI_EXTRA.has(ch)) {
      out += ch;
      continue;
    }
    const base = ch.normalize("NFD").replace(/\p{M}/gu, "");
    out += base && [...base].every((b) => isPlain(b.codePointAt(0)!)) ? base : "?";
  }
  return out;
}

/** Lines of at most `width` points. A word longer than a line is broken. */
export function wrapText(text: string, font: PDFFont, size: number, width: number): string[] {
  const words = pdfText(text).split(/ +/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  const fits = (s: string) => font.widthOfTextAtSize(s, size) <= width;
  for (let word of words) {
    while (!fits(word)) {
      let cut = word.length - 1;
      while (cut > 1 && !fits(word.slice(0, cut))) cut--;
      if (line) {
        lines.push(line);
        line = "";
      }
      lines.push(word.slice(0, cut));
      word = word.slice(cut);
    }
    const next = line ? `${line} ${word}` : word;
    if (fits(next)) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

function hex(h: string): RGB {
  const n = parseInt(h.slice(1), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

const BLACK = rgb(0, 0, 0);
const WHITE = rgb(1, 1, 1);

type Fonts = { regular: PDFFont; bold: PDFFont };

async function newDoc(
  data: ReportData,
  title: string,
): Promise<{ doc: PDFDocument; fonts: Fonts }> {
  const doc = await PDFDocument.create();
  doc.setTitle(pdfText(title));
  doc.setAuthor(pdfText(data.brand === "fund" ? SITE.fundName : `${SITE.name}, ${SITE.title}`));
  doc.setSubject(pdfText(`${data.booksLabel}, ${data.monthLabel}`));
  doc.setCreator("Monthly report button");
  doc.setProducer("pdf-lib");
  doc.setCreationDate(data.generatedAt);
  doc.setModificationDate(data.generatedAt);
  doc.setLanguage("en");
  const [regular, bold] = await Promise.all([
    doc.embedFont(StandardFonts.Helvetica),
    doc.embedFont(StandardFonts.HelveticaBold),
  ]);
  return { doc, fonts: { regular, bold } };
}

/** Who the report is from: the Fund's reports never carry the campaign's name. */
function owner(data: ReportData): string {
  return data.brand === "fund"
    ? `${SITE.fundName}, Colihaut Constituency`
    : `${SITE.name}, ${SITE.title}`;
}

const generatedLine = (data: ReportData) =>
  `Made on ${formatDate(data.generatedAt)} from approved entries only.`;

function entryWhatFor(e: PublicEntry): string {
  const parts = [e.description];
  if (e.project) parts.push(`Project: ${e.project.name}`);
  if (e.method === "in_kind") parts.push("Gift of goods or time, estimated value");
  else parts.push(METHOD_LABELS[e.method]);
  const original = originalAmountLabel(e);
  if (original) parts.push(`Sent as ${original}`);
  if (e.correctsNumber !== null) parts.push(`Corrects entry #${e.correctsNumber}`);
  return parts.join(". ");
}

// ---------------------------------------------------------------------------
// The full report
// ---------------------------------------------------------------------------

const A4 = PageSizes.A4;
const MARGIN = 48;
const TOP = A4[1] - MARGIN - 18; // under the running header
const BOTTOM = MARGIN + 24; // over the footer
const WIDTH = A4[0] - MARGIN * 2;

type Cell = { text: string; width: number; align?: "left" | "right"; bold?: boolean };

class Writer {
  page!: PDFPage;
  y = TOP;
  readonly pages: PDFPage[] = [];

  constructor(
    readonly doc: PDFDocument,
    readonly fonts: Fonts,
    readonly ink: RGB,
    readonly muted: RGB,
    readonly accent: RGB,
  ) {
    this.newPage();
  }

  newPage() {
    this.page = this.doc.addPage(A4);
    this.pages.push(this.page);
    this.y = TOP;
  }

  ensure(height: number) {
    if (this.y - height < BOTTOM) this.newPage();
  }

  gap(points: number) {
    this.y -= points;
  }

  text(
    s: string,
    o: { size?: number; bold?: boolean; color?: RGB; indent?: number; keep?: number } = {},
  ) {
    const size = o.size ?? 10;
    const font = o.bold ? this.fonts.bold : this.fonts.regular;
    const indent = o.indent ?? 0;
    const lines = wrapText(s, font, size, WIDTH - indent);
    const lead = size * 1.3;
    this.ensure(Math.min(lines.length, o.keep ?? 1) * lead);
    for (const line of lines) {
      this.ensure(lead);
      this.y -= size;
      this.page.drawText(line, {
        x: MARGIN + indent,
        y: this.y,
        size,
        font,
        color: o.color ?? this.ink,
      });
      this.y -= lead - size;
    }
  }

  heading(s: string) {
    this.gap(14);
    // Keep a heading with at least a few lines of what follows.
    this.ensure(50);
    this.text(s, { size: 15, bold: true, color: this.accent });
    this.page.drawLine({
      start: { x: MARGIN, y: this.y },
      end: { x: MARGIN + WIDTH, y: this.y },
      thickness: 1.5,
      color: this.accent,
    });
    this.gap(8);
  }

  /** One table row; cells wrap, the row is as tall as its tallest cell. */
  row(cells: Cell[], o: { size?: number; header?: boolean; rule?: boolean } = {}) {
    const size = o.size ?? 9;
    const lead = size * 1.3;
    const wrapped = cells.map((c) =>
      wrapText(
        c.text,
        c.bold || o.header ? this.fonts.bold : this.fonts.regular,
        size,
        c.width - 6,
      ),
    );
    const height = Math.max(...wrapped.map((l) => l.length)) * lead + 4;
    this.ensure(height);
    if (o.header) {
      this.page.drawRectangle({
        x: MARGIN,
        y: this.y - height,
        width: WIDTH,
        height,
        color: rgb(0.93, 0.93, 0.93),
      });
    }
    let x = MARGIN;
    cells.forEach((c, i) => {
      const font = c.bold || o.header ? this.fonts.bold : this.fonts.regular;
      wrapped[i].forEach((line, j) => {
        const w = font.widthOfTextAtSize(line, size);
        this.page.drawText(line, {
          x: c.align === "right" ? x + c.width - 3 - w : x + 3,
          y: this.y - 2 - size - j * lead,
          size,
          font,
          color: this.ink,
        });
      });
      x += c.width;
    });
    this.y -= height;
    if (o.rule !== false) {
      this.page.drawLine({
        start: { x: MARGIN, y: this.y },
        end: { x: MARGIN + WIDTH, y: this.y },
        thickness: 0.5,
        color: rgb(0.75, 0.75, 0.75),
      });
    }
  }

  /** Label on the left, figure on the right. */
  figure(label: string, value: string, o: { bold?: boolean; size?: number } = {}) {
    this.row(
      [
        { text: label, width: WIDTH - 150, bold: o.bold },
        { text: value, width: 150, align: "right", bold: o.bold },
      ],
      { size: o.size ?? 11 },
    );
  }
}

function sampleStamp(page: PDFPage, fonts: Fonts, y: number, size: number) {
  const text = "SAMPLE DATA: these are not real figures";
  const w = fonts.bold.widthOfTextAtSize(text, size);
  const h = size * 1.8;
  page.drawRectangle({ x: MARGIN, y: y - h, width: WIDTH, height: h, color: BLACK });
  page.drawText(text, {
    x: MARGIN + (WIDTH - w) / 2,
    y: y - h + size * 0.55,
    size,
    font: fonts.bold,
    color: WHITE,
  });
  return h;
}

function drawChart(w: Writer, data: ReportData, colours: { in: RGB; out: RGB }) {
  if (data.chart.every((m) => m.inCents === 0 && m.outCents === 0)) {
    w.text("No money moved in these books in the six months up to this one.");
    return;
  }
  const height = 150;
  const labelSpace = 30;
  w.ensure(height + labelSpace + 30);
  const top = w.y;
  const baseY = top - height - 14;
  const max = Math.max(1, ...data.chart.flatMap((m) => [m.inCents, m.outCents]));
  const groupWidth = WIDTH / data.chart.length;
  const barWidth = Math.min(28, groupWidth / 3);
  const size = 7;
  const { regular, bold } = w.fonts;

  w.page.drawLine({
    start: { x: MARGIN, y: baseY },
    end: { x: MARGIN + WIDTH, y: baseY },
    thickness: 1,
    color: w.ink,
  });

  data.chart.forEach((m, i) => {
    const cx = MARGIN + groupWidth * i + groupWidth / 2;
    const bars = [
      { cents: m.inCents, colour: colours.in, x: cx - barWidth - 2 },
      { cents: m.outCents, colour: colours.out, x: cx + 2 },
    ];
    for (const b of bars) {
      const h = Math.max(0, (Math.max(0, b.cents) / max) * (height - 12));
      if (h > 0) {
        w.page.drawRectangle({ x: b.x, y: baseY, width: barWidth, height: h, color: b.colour });
      }
      const label = pdfText(formatEcCents(b.cents, { whole: true }).replace("EC$", ""));
      const lw = regular.widthOfTextAtSize(label, size);
      w.page.drawText(label, {
        x: b.x + barWidth / 2 - lw / 2,
        y: baseY + h + 2,
        size,
        font: regular,
        color: w.ink,
      });
    }
    const month = pdfText(formatMonth(m.month, true));
    const isThis = m.month === data.month.slice(0, 7);
    const font = isThis ? bold : regular;
    const mw = font.widthOfTextAtSize(month, 9);
    w.page.drawText(month, { x: cx - mw / 2, y: baseY - 12, size: 9, font, color: w.ink });
  });

  // Legend: a swatch AND a word, never colour alone.
  const ly = baseY - labelSpace;
  let lx = MARGIN;
  for (const [label, colour] of [
    ["Money in (EC$)", colours.in],
    ["Money out, fees included (EC$)", colours.out],
  ] as const) {
    w.page.drawRectangle({ x: lx, y: ly, width: 10, height: 10, color: colour });
    w.page.drawText(label, { x: lx + 14, y: ly + 1, size: 9, font: regular, color: w.ink });
    lx += 14 + regular.widthOfTextAtSize(label, 9) + 24;
  }
  w.y = ly - 10;
  w.text("Left bar: money in. Right bar: money out. In-kind gifts are not counted.", {
    size: 8,
    color: w.muted,
  });
}

function bankCheckLines(data: ReportData): string[] {
  return data.bankChecks.map(({ bucket, check }) => {
    const name = BUCKET_LABELS[bucket];
    if (!check) return `${name}: not yet checked against the bank statement.`;
    const diff =
      check.differenceCents === 0
        ? "the bank and the books match"
        : `difference (bank minus books) ${formatEcCents(check.differenceCents)}${check.explanation ? `: ${check.explanation}` : ""}`;
    return `${name}: reconciled, checked by two people on ${formatDate(check.checkedAt)}; ${diff}.`;
  });
}

export async function renderFullReport(
  data: ReportData,
  o: { siteUrl: string },
): Promise<Uint8Array> {
  const title = reportTitle(data.books, data.month, "full");
  const { doc, fonts } = await newDoc(data, title);
  const c = brandColours[data.brand];
  const ink = hex(c.ink);
  const w = new Writer(doc, fonts, ink, hex(c["ink-muted"]), hex(c.night));
  const t = data.monthTotals;

  w.text(owner(data), { size: 11, color: w.muted });
  w.gap(4);
  w.text(`Monthly money report: ${data.monthLabel}`, { size: 22, bold: true, color: w.accent });
  w.text(`Books: ${data.booksLabel}`, { size: 13, bold: true });
  w.text(data.booksNote, { size: 10 });
  w.text(generatedLine(data), { size: 9, color: w.muted });
  if (data.isSample) {
    w.gap(8);
    w.y -= sampleStamp(w.page, fonts, w.y, 13);
  }

  w.heading("Summary");
  w.figure(`Balance at the start of ${data.monthLabel}`, formatEcCents(data.openingCents));
  w.figure("Money in this month", formatEcCents(t.raisedCents));
  w.figure(
    `Money out this month (fees included${t.feesCents ? `: ${formatEcCents(t.feesCents)} in fees` : ""})`,
    formatEcCents(t.spentCents),
  );
  w.figure(`Balance at the end of ${data.monthLabel}`, formatEcCents(data.closingCents), {
    bold: true,
  });
  w.gap(4);
  w.text("Start + money in - money out = end. The end balance is what should be in the bank.", {
    size: 9,
    color: w.muted,
  });
  if (t.inKindCents) {
    w.text(
      `Gifts of goods or time this month, at their estimated value: ${formatEcCents(t.inKindCents)}. Not counted in the totals above.`,
      { size: 9 },
    );
  }

  w.heading("Money in and out, month by month");
  drawChart(w, data, { in: hex(c["money-in"]), out: hex(c["money-out"]) });

  const inCols = [36, 62, 120, WIDTH - 36 - 62 - 120 - 84, 84];
  w.heading(`Money in: ${data.moneyIn.length} ${data.moneyIn.length === 1 ? "entry" : "entries"}`);
  if (!data.moneyIn.length) w.text("No money came in this month.");
  else {
    w.row(
      ["#", "Date", "From", "What for", "Amount (EC$)"].map((text, i) => ({
        text,
        width: inCols[i],
        align: i === 4 ? ("right" as const) : undefined,
      })),
      { header: true },
    );
    for (const e of data.moneyIn) {
      w.row([
        { text: `#${e.number}`, width: inCols[0] },
        { text: formatShortDate(e.occurredOn), width: inCols[1] },
        { text: e.donorName ?? "Anonymous donor", width: inCols[2] },
        { text: entryWhatFor(e), width: inCols[3] },
        {
          text: `${formatEcCents(e.amountCents)}${e.isEstimate ? " (est.)" : ""}`,
          width: inCols[4],
          align: "right",
        },
      ]);
    }
  }

  const outCols = [36, 62, 120, WIDTH - 36 - 62 - 120 - 84 - 60, 84, 60];
  w.heading(
    `Money out: ${data.moneyOut.length} ${data.moneyOut.length === 1 ? "entry" : "entries"}`,
  );
  if (!data.moneyOut.length) w.text("No money went out this month.");
  else {
    w.row(
      ["#", "Date", "Paid to", "What for", "Amount (EC$)", "Fees"].map((text, i) => ({
        text,
        width: outCols[i],
        align: i >= 4 ? ("right" as const) : undefined,
      })),
      { header: true },
    );
    for (const e of data.moneyOut) {
      w.row([
        { text: `#${e.number}`, width: outCols[0] },
        { text: formatShortDate(e.occurredOn), width: outCols[1] },
        { text: payeeLabel(e.payee), width: outCols[2] },
        { text: entryWhatFor(e), width: outCols[3] },
        { text: formatEcCents(e.amountCents), width: outCols[4], align: "right" },
        { text: e.feesCents ? formatEcCents(e.feesCents) : "-", width: outCols[5], align: "right" },
      ]);
    }
  }
  const inFees = data.moneyIn.reduce((s, e) => s + (e.method === "in_kind" ? 0 : e.feesCents), 0);
  if (inFees) {
    w.gap(4);
    w.text(
      `Fees taken from money coming in (bank or transfer charges): ${formatEcCents(inFees)}. Counted in money out.`,
      { size: 9 },
    );
  }

  w.heading("Checked against the bank");
  for (const line of bankCheckLines(data)) w.text(line, { size: 10 });

  w.heading("Projects");
  if (!data.projects.length) w.text("No projects are kept in these books yet.");
  for (const p of data.projects) {
    w.text(`${projectLine(p)}${p.isSample ? " (SAMPLE)" : ""}`, { size: 10 });
    w.gap(2);
  }
  w.text(
    `Progress is worked out from each project's milestones, as of ${formatDate(data.generatedAt)}.`,
    {
      size: 8,
      color: w.muted,
    },
  );

  w.heading("Check it yourself");
  w.text(
    `Every entry, with its receipt, is on the website: ${o.siteUrl}${data.checkPath}. Each entry has a number (like #12): ask about any of them and we will show you the paperwork.`,
    { size: 10 },
  );
  w.text(
    "Mistakes are never rubbed out: a new entry corrects them, and both stay. Nobody approves their own entry.",
    { size: 10 },
  );

  // Running header and footer, now that the page count is known.
  const total = w.pages.length;
  w.pages.forEach((page, i) => {
    const head = pdfText(`${data.booksLabel}: ${data.monthLabel}`);
    page.drawText(head, {
      x: MARGIN,
      y: A4[1] - MARGIN,
      size: 8,
      font: fonts.regular,
      color: w.muted,
    });
    if (data.isSample) {
      const s = "SAMPLE";
      page.drawText(s, {
        x: MARGIN + WIDTH - fonts.bold.widthOfTextAtSize(s, 10),
        y: A4[1] - MARGIN,
        size: 10,
        font: fonts.bold,
        color: BLACK,
      });
    }
    const foot = pdfText(`Page ${i + 1} of ${total}. ${generatedLine(data)}`);
    page.drawText(foot, { x: MARGIN, y: MARGIN - 6, size: 8, font: fonts.regular, color: w.muted });
  });

  return doc.save();
}

// ---------------------------------------------------------------------------
// The one-page notice-board summary
// ---------------------------------------------------------------------------

const SHEET_MARGIN = 40;
const SHEET_WIDTH = A4[0] - SHEET_MARGIN * 2;
const BLANK = "________________";

export async function renderSummarySheet(
  data: ReportData,
  o: { siteUrl: string; askInPerson: string | null; whatsApp: string | null },
): Promise<Uint8Array> {
  const { doc, fonts } = await newDoc(data, reportTitle(data.books, data.month, "summary"));
  const page = doc.addPage(A4);
  const { regular, bold } = fonts;
  let y = A4[1] - SHEET_MARGIN;

  const lines = (s: string, size: number, font: PDFFont, width = SHEET_WIDTH) =>
    wrapText(s, font, size, width);
  const draw = (s: string, size: number, font: PDFFont, x = SHEET_MARGIN, width = SHEET_WIDTH) => {
    for (const line of lines(s, size, font, width)) {
      y -= size;
      page.drawText(line, { x, y, size, font, color: BLACK });
      y -= size * 0.3;
    }
  };
  const rule = (thickness = 2) => {
    page.drawLine({
      start: { x: SHEET_MARGIN, y },
      end: { x: SHEET_MARGIN + SHEET_WIDTH, y },
      thickness,
      color: BLACK,
    });
  };

  // Heading
  draw(owner(data), 13, regular);
  y -= 4;
  draw(`Money report: ${data.monthLabel}`, 30, bold);
  draw(`${KWEYOL.everyDollar.kw} (${KWEYOL.everyDollar.en}). ${data.booksLabel}`, 16, bold);
  draw(data.booksNote, 12, regular);
  if (data.isSample) {
    y -= 6;
    y -= sampleStamp(page, fonts, y, 16);
  }
  y -= 10;
  rule(3);
  y -= 6;

  // The three figures, large.
  const t = data.monthTotals;
  const big = (label: string, value: string, size: number) => {
    const valueText = pdfText(value);
    const vw = bold.widthOfTextAtSize(valueText, size);
    const labelLines = lines(label, 18, regular, SHEET_WIDTH - vw - 16);
    const h = Math.max(size, labelLines.length * 18 * 1.25) + 10;
    const top = y;
    labelLines.forEach((line, i) => {
      page.drawText(line, {
        x: SHEET_MARGIN,
        y: top - 18 - i * 18 * 1.25 - 4,
        size: 18,
        font: regular,
        color: BLACK,
      });
    });
    page.drawText(valueText, {
      x: SHEET_MARGIN + SHEET_WIDTH - vw,
      y: top - size - 2,
      size,
      font: bold,
      color: BLACK,
    });
    y = top - h;
    rule(1);
  };
  big("Money in this month", formatEcCents(t.raisedCents), 30);
  big("Money out this month (bank fees included)", formatEcCents(t.spentCents), 30);
  big("Balance at the end of the month", formatEcCents(data.closingCents), 34);
  y -= 8;
  draw(
    `We started the month with ${formatEcCents(data.openingCents)}. Start + money in - money out = balance.`,
    13,
    regular,
  );
  if (t.inKindCents) {
    draw(
      `Gifts of goods or time, at estimated value: ${formatEcCents(t.inKindCents)} (not in the totals).`,
      13,
      regular,
    );
  }
  const checked = data.bankChecks.every((b) => b.check);
  draw(
    checked
      ? "Checked against the bank statement by two people: YES"
      : "Checked against the bank statement: NOT YET (we will post it when it is done)",
    14,
    bold,
  );

  // The questions box goes at the bottom; measure it first so the projects fit above it.
  const ask = `Questions? Ask in person on ${o.askInPerson ?? BLANK} or WhatsApp ${o.whatsApp ?? BLANK}`;
  const askLines = lines(ask, 18, bold, SHEET_WIDTH - 24);
  const site = `See every entry and its receipt: ${o.siteUrl}${data.checkPath}`;
  const siteLines = lines(site, 12, regular, SHEET_WIDTH - 24);
  const footLine = `${generatedLine(data)} The website and this sheet show the same figures.`;
  const footLines = lines(footLine, 9, regular);
  const boxHeight = askLines.length * 18 * 1.3 + siteLines.length * 12 * 1.3 + 26;
  const footHeight = footLines.length * 9 * 1.3 + 6;
  const bottomOfProjects = SHEET_MARGIN + footHeight + boxHeight + 14;

  // Projects: one line each, shrinking the type to fit; any left over are counted.
  y -= 10;
  draw("Our projects", 20, bold);
  y -= 2;
  const projectTexts = data.projects.map(
    (p) => `${projectLine(p)}${p.isSample ? " (SAMPLE)" : ""}`,
  );
  const space = y - bottomOfProjects;
  // Height of each project's line at a type size (wrapped once per size).
  const heightsAt = (s: number) =>
    projectTexts.map((text) => lines(text, s, regular, SHEET_WIDTH - 14).length * s * 1.3 + 3);
  const sum = (hs: number[]) => hs.reduce((a, b) => a + b, 0);
  let size = 15;
  let heights = heightsAt(size);
  while (size > 11 && sum(heights) > space) heights = heightsAt(--size);
  let shown = projectTexts.length;
  if (sum(heights) > space) {
    // Leave room for the "...and N more" line.
    let used = size * 1.3;
    shown = 0;
    while (shown < heights.length && used + heights[shown] <= space) used += heights[shown++];
  }
  if (!projectTexts.length) draw("No projects are kept in these books yet.", 14, regular);
  for (const text of projectTexts.slice(0, shown)) {
    const ls = lines(text, size, regular, SHEET_WIDTH - 14);
    page.drawCircle({ x: SHEET_MARGIN + 4, y: y - size * 0.35, size: 2.5, color: BLACK });
    for (const line of ls) {
      y -= size;
      page.drawText(line, { x: SHEET_MARGIN + 14, y, size, font: regular, color: BLACK });
      y -= size * 0.3;
    }
    y -= 3;
  }
  if (shown < projectTexts.length) {
    draw(`...and ${projectTexts.length - shown} more projects on the website.`, size, bold);
  }

  // Questions box, fixed to the bottom of the page.
  let by = SHEET_MARGIN + footHeight + boxHeight;
  page.drawRectangle({
    x: SHEET_MARGIN,
    y: SHEET_MARGIN + footHeight,
    width: SHEET_WIDTH,
    height: boxHeight,
    borderColor: BLACK,
    borderWidth: 3,
  });
  by -= 12;
  for (const line of askLines) {
    by -= 18;
    page.drawText(line, { x: SHEET_MARGIN + 12, y: by, size: 18, font: bold, color: BLACK });
    by -= 18 * 0.3;
  }
  by -= 4;
  for (const line of siteLines) {
    by -= 12;
    page.drawText(line, { x: SHEET_MARGIN + 12, y: by, size: 12, font: regular, color: BLACK });
    by -= 12 * 0.3;
  }
  let fy = SHEET_MARGIN + footHeight - 4;
  for (const line of footLines) {
    fy -= 9;
    page.drawText(line, { x: SHEET_MARGIN, y: fy, size: 9, font: regular, color: BLACK });
    fy -= 9 * 0.3;
  }

  return doc.save();
}
