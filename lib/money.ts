/**
 * Money is stored as integer EC$ cents. These helpers only format it.
 * The EC$ is pegged at 2.70 to the US$ (Eastern Caribbean Central Bank).
 */

export const EC_PER_USD = 2.7;

const twoPlaces = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const wholeUnits = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export function assertCents(cents: number): void {
  if (!Number.isSafeInteger(cents)) {
    throw new Error(`Money must be whole cents, got ${cents}`);
  }
}

/** 1240000 -> "EC$12,400.00"; negatives use a real minus sign: "−EC$50.00". */
export function formatEcCents(cents: number, opts: { whole?: boolean } = {}): string {
  assertCents(cents);
  const sign = cents < 0 ? "\u2212" : "";
  const units = Math.abs(cents) / 100;
  const body = opts.whole ? wholeUnits.format(Math.round(units)) : twoPlaces.format(units);
  return `${sign}EC$${body}`;
}

/** US$ equivalent at the fixed peg, rounded to whole dollars: "≈ US$4,593". */
export function formatUsdEquivalent(cents: number): string {
  assertCents(cents);
  const usd = Math.round(Math.abs(cents) / 100 / EC_PER_USD);
  const sign = cents < 0 ? "\u2212" : "";
  return `\u2248 ${sign}US$${wholeUnits.format(usd)}`;
}

/** Spoken form for screen readers: "12,400 Eastern Caribbean dollars". */
export function spokenEcCents(cents: number): string {
  assertCents(cents);
  const neg = cents < 0 ? "minus " : "";
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100);
  const rest = abs % 100;
  const d = `${wholeUnits.format(dollars)} Eastern Caribbean dollar${dollars === 1 ? "" : "s"}`;
  return rest ? `${neg}${d} and ${rest} cent${rest === 1 ? "" : "s"}` : `${neg}${d}`;
}
