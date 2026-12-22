import { cx } from "@/lib/cx";
import { formatEcCents, spokenEcCents } from "@/lib/money";
import { fundedShare } from "@/lib/projects";

/**
 * The second bar on a project: money raised of the budget ("EC$2,000 of EC$5,000 raised").
 * Solid fill on a plain track, so it never reads as the striped milestone bar. Without a
 * budget there's no bar, only the amount raised and an honest "not costed yet".
 */
export function MoneyBar({
  raisedCents,
  budgetCents,
  label,
  size = "sm",
  className,
}: {
  raisedCents: number;
  budgetCents: number | null;
  /** Accessible name, e.g. "Money raised for the Bioche court". */
  label: string;
  size?: "sm" | "lg";
  className?: string;
}) {
  const share = fundedShare(raisedCents, budgetCents);
  const raised = formatEcCents(raisedCents, { whole: true });

  if (!share || budgetCents === null) {
    if (raisedCents <= 0) return null;
    return (
      <p className={cx("text-sm", className)}>
        <span className="font-bold tabular-nums">{raised}</span> raised{" "}
        <span className="text-ink-muted">(budget not set yet)</span>
      </p>
    );
  }

  const budget = formatEcCents(budgetCents, { whole: true });
  const words = `${spokenEcCents(raisedCents)} raised of ${spokenEcCents(budgetCents)}`;
  return (
    <div className={cx("w-full", className)}>
      <p
        className={cx("flex flex-wrap items-baseline gap-x-1.5", size === "lg" ? "" : "text-sm")}
        aria-hidden="true"
      >
        <span className="font-bold tabular-nums">{raised}</span>
        <span>of {budget} raised</span>
        {share.over ? <span className="text-ink-muted">(more than the budget)</span> : null}
      </p>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={share.percent}
        aria-valuetext={`${share.percent}%: ${words}`}
        className={cx(
          "mt-1.5 w-full rounded-sm border-2 border-ink bg-ground p-0.5",
          size === "lg" ? "h-5" : "h-3",
        )}
      >
        <span
          className="block h-full bg-ink"
          style={{ width: `${share.percent}%`, minWidth: share.percent > 0 ? "0.25rem" : 0 }}
        />
      </div>
    </div>
  );
}
