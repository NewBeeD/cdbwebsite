import { describe, expect, it } from "vitest";
import { importTemplateCsv, parseCsv, previewImport } from "./money-import";

const ctx = {
  today: "2026-12-22",
  projects: [{ id: "11111111-1111-4111-8111-111111111111", slug: "sample-court" }],
};

describe("parseCsv", () => {
  it("handles quotes, commas inside quotes, CRLF, a BOM and blank lines", () => {
    const text = '\uFEFFa,b,c\r\n1,"two, and ""three""",4\r\n\r\n5,6,7';
    expect(parseCsv(text)).toEqual([
      ["a", "b", "c"],
      ["1", 'two, and "three"', "4"],
      ["5", "6", "7"],
    ]);
  });

  it("reads semicolon files from European Excel settings", () => {
    expect(parseCsv("a;b\n1;2\n")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });
});

describe("previewImport", () => {
  it("accepts the template's own sample row", () => {
    const preview = previewImport(importTemplateCsv(), ctx);
    expect(preview.ok && [preview.valid, preview.invalid]).toEqual([1, 0]);
  });

  it("checks every row with the form's rules and gives its spreadsheet line", () => {
    const csv = [
      "date,direction,books,project,amount,currency,rate,method,description,donor_name,donor_location",
      "2026-11-02,In,Campaign,,100,USD,2.70,Bank transfer,SAMPLE diaspora gift,SAMPLE Donor,diaspora",
      "2026-11-03,in,restricted,,50,,,cash,SAMPLE no project,,",
      "2026-11-31,sideways,campaign,,abc,,,cash,,,",
    ].join("\n");
    const preview = previewImport(csv, ctx);
    if (!preview.ok) throw new Error(preview.problem);
    expect([preview.valid, preview.invalid]).toEqual([1, 2]);
    const [first, second, third] = preview.rows;
    expect(first.line).toBe(2);
    expect(first.donorName).toBe("SAMPLE Donor");
    expect(first.result.ok && first.result.value).toMatchObject({
      amountCents: 27_000,
      method: "bank_transfer",
      donor: { kind: "new", location: "diaspora" },
    });
    expect(second.result.ok ? [] : second.result.errors).toEqual([
      "Restricted money is always for one project. Choose it.",
    ]);
    expect(third.result.ok ? 0 : third.result.errors.length).toBeGreaterThanOrEqual(4);
  });

  it("explains a wrong file instead of guessing", () => {
    expect(previewImport("date,amount\n", ctx)).toMatchObject({ ok: false });
    expect(previewImport("date,colour\n2026-01-01,red", ctx)).toMatchObject({
      ok: false,
      problem: expect.stringMatching(/Unknown column: colour/),
    });
  });
});
