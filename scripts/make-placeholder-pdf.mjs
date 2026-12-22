// Writes a one-page placeholder PDF: `node scripts/make-placeholder-pdf.mjs out.pdf "Line 1" "Line 2"`.
// Used for public/docs until the real manifesto and brochure PDFs are ready.
import { writeFileSync } from "node:fs";

const [out, ...lines] = process.argv.slice(2);
if (!out || lines.length === 0) throw new Error("usage: make-placeholder-pdf.mjs out.pdf line...");

const esc = (s) => s.replace(/[\\()]/g, (c) => `\\${c}`);
const text = lines
  .map((l, i) => `BT /F1 ${i === 0 ? 22 : 13} Tf 60 ${740 - i * 30} Td (${esc(l)}) Tj ET`)
  .join("\n");
const objects = [
  "<< /Type /Catalog /Pages 2 0 R >>",
  "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
  `<< /Length ${Buffer.byteLength(text)} >>\nstream\n${text}\nendstream`,
  "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
];
let pdf = "%PDF-1.4\n";
const offsets = [];
objects.forEach((body, i) => {
  offsets.push(Buffer.byteLength(pdf));
  pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
});
const xref = Buffer.byteLength(pdf);
pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
pdf += offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
writeFileSync(out, pdf);
