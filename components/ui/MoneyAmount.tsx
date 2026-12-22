import { cx } from "@/lib/cx";
import { formatEcCents, formatUsdEquivalent, spokenEcCents } from "@/lib/money";

type MoneyAmountProps = {
  /** Integer EC$ cents, as stored. */
  cents: number;
  /** Adds an "≈ US$" line at the 2.70 peg, for the diaspora. */
  showUsd?: boolean;
  /** "lg" paints the figure for totals; "md" for tables and body text. */
  size?: "md" | "lg";
  /** Short label above the figure, e.g. "Raised". */
  label?: string;
  className?: string;
};

/** EC$ amounts in tabular figures, so columns of money line up. */
export function MoneyAmount({
  cents,
  showUsd = false,
  size = "md",
  label,
  className,
}: MoneyAmountProps) {
  const text = formatEcCents(cents);
  return (
    <span className={cx("inline-flex flex-col", className)}>
      {label ? <span className="text-sm text-ink-muted">{label}</span> : null}
      <span
        className={cx("tabular-nums", size === "lg" ? "paint text-3xl text-data" : "font-semibold")}
      >
        <span aria-hidden="true">{text}</span>
        <span className="sr-only">{spokenEcCents(cents)}</span>
      </span>
      {showUsd ? (
        <span className="text-sm text-ink-muted tabular-nums">
          <span aria-hidden="true">{formatUsdEquivalent(cents)}</span>
          <span className="sr-only">
            about {formatUsdEquivalent(cents).replace("\u2248 ", "").replace("US$", "")} US dollars
          </span>
        </span>
      ) : null}
    </span>
  );
}
