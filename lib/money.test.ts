import { describe, expect, it } from "vitest";
import { formatEcCents, formatUsdEquivalent, spokenEcCents } from "./money";

describe("money formatting", () => {
  it("formats EC$ cents with grouping and two places", () => {
    expect(formatEcCents(1_240_000)).toBe("EC$12,400.00");
    expect(formatEcCents(5)).toBe("EC$0.05");
    expect(formatEcCents(1_240_050, { whole: true })).toBe("EC$12,401");
  });

  it("uses a real minus sign for negatives", () => {
    expect(formatEcCents(-5000)).toBe("\u2212EC$50.00");
  });

  it("refuses fractions of a cent", () => {
    expect(() => formatEcCents(10.5)).toThrow();
  });

  it("gives a US$ equivalent at the 2.70 peg", () => {
    expect(formatUsdEquivalent(1_240_000)).toBe("\u2248 US$4,593");
  });

  it("has a spoken form for screen readers", () => {
    expect(spokenEcCents(1_240_050)).toBe("12,400 Eastern Caribbean dollars and 50 cents");
    expect(spokenEcCents(100)).toBe("1 Eastern Caribbean dollar");
  });
});
