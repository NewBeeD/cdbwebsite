import { cx } from "@/lib/cx";
import { ageInWords, formatDate, freshness, toDate } from "@/lib/dates";
import { ClockIcon } from "./icons";

type DateStampProps = {
  /** The latest change to this page's data. */
  updated: Date | string;
  /**
   * The current time, passed in by the page (after `await connection()`),
   * so the stamp can weather when a page goes quiet. Without it the stamp
   * only shows the date.
   */
  now?: Date | string;
  label?: string;
  className?: string;
};

/**
 * "Last updated 14 Dec 2026". A quiet site is worse than none, so the
 * stamp weathers: after two weeks it says how long it has been, after
 * six weeks its paint fades to a dashed outline and it says so plainly.
 */
export function DateStamp({ updated, now, label = "Last updated", className }: DateStampProps) {
  const state = now ? freshness(updated, now) : "fresh";
  const iso = toDate(updated).toISOString();

  return (
    <p
      className={cx(
        "inline-flex items-center gap-1.5 rounded-sm text-sm",
        state === "fresh" && "text-ink-muted",
        state === "weathering" && "border-2 border-rule-soft px-2 py-0.5 text-ink-muted",
        state === "weathered" &&
          "border-2 border-dashed border-rule bg-[repeating-linear-gradient(135deg,var(--c-ground-2)_0_4px,transparent_4px_8px)] px-2 py-0.5 text-ink",
        className,
      )}
    >
      <ClockIcon size={16} className="shrink-0" />
      <span>
        {label} <time dateTime={iso}>{formatDate(updated)}</time>
        {now && state !== "fresh" ? (
          <span className={cx(state === "weathered" && "font-semibold")}>
            {state === "weathered" ? ". No update for " : " ("}
            {state === "weathered"
              ? ageInWords(updated, now).replace(" ago", "")
              : ageInWords(updated, now)}
            {state === "weathered" ? "" : ")"}
          </span>
        ) : null}
      </span>
    </p>
  );
}
