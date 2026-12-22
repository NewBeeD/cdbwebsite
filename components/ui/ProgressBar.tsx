import { cx } from "@/lib/cx";
import { formatDate, formatShortDate, toDate } from "@/lib/dates";
import {
  computeProgress,
  explainProgress,
  summariseProgress,
  type Milestone,
} from "@/lib/progress";
import { ChevronRightIcon, CompletedIcon } from "./icons";

type ProgressBarProps = {
  /** The bar is calculated from these. There is no way to pass a percentage. */
  milestones: readonly Milestone[];
  /** Accessible name, e.g. "Progress on the Bioche basketball court". */
  label: string;
  /** "lg" shows the painted percentage; "sm" is for lists. */
  size?: "lg" | "sm";
  className?: string;
};

/**
 * A striped track with one segment per milestone: painted when done,
 * striped when not. "Why 60%?" opens the working on tap (a native
 * <details>, so it works without JavaScript).
 */
export function ProgressBar({ milestones, label, size = "lg", className }: ProgressBarProps) {
  const p = computeProgress(milestones);
  const summary = summariseProgress(p);

  return (
    <div className={cx("w-full", className)}>
      <div className={cx("flex items-baseline justify-between gap-3", p.total === 0 && "hidden")}>
        {size === "lg" ? (
          <span className="paint text-5xl text-data" aria-hidden="true">
            {p.percent}%
          </span>
        ) : (
          <span className="text-sm font-bold text-data" aria-hidden="true">
            {p.percent}%
          </span>
        )}
        <span className="text-right text-sm text-ink-muted" aria-hidden="true">
          {p.done} of {p.total} done
        </span>
      </div>

      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={p.percent}
        aria-valuetext={`${p.percent}%: ${explainProgress(milestones)}`}
        className={cx(
          "mt-2 flex w-full gap-0.5 rounded-sm border-2 border-data bg-ground p-0.5",
          size === "lg" ? "h-7" : "h-4",
        )}
      >
        {p.total === 0 ? (
          <span className="h-full w-full bg-[repeating-linear-gradient(90deg,var(--c-track)_0_4px,transparent_4px_8px)]" />
        ) : (
          milestones.map((m, i) => (
            <span
              key={i}
              style={{ flexGrow: p.shares[i], flexBasis: 0 }}
              className={cx(
                "h-full min-w-1",
                m.done
                  ? "bg-data"
                  : "bg-[repeating-linear-gradient(90deg,var(--c-track)_0_4px,transparent_4px_8px)]",
              )}
            />
          ))
        )}
      </div>

      {p.total === 0 ? (
        <p className="mt-2 border-y border-rule-soft py-2.5 text-sm text-ink-muted">
          {summary}. The bar starts when the first milestones are written down.
        </p>
      ) : (
        <details className="group mt-2 border-y border-rule-soft">
          <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 py-1 font-semibold text-action hover:text-action-hover">
            <span>
              Why {p.percent}%?{" "}
              <span className="font-normal text-ink-muted">Tap to see each step</span>
            </span>
            <ChevronRightIcon className="shrink-0 transition-transform duration-[var(--dur-base)] ease-out group-open:rotate-90" />
          </summary>
          <div className="pb-3">
            <p className="text-sm text-ink-muted">{summary}:</p>
            <ol className="mt-2 space-y-1.5">
              {milestones.map((m, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span
                    className={cx(
                      "mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-sm border-2 border-data",
                      m.done ? "bg-data text-on-hull" : "bg-ground",
                    )}
                    aria-hidden="true"
                  >
                    {m.done ? <CompletedIcon size={14} /> : null}
                  </span>
                  <span>
                    <span className="sr-only">{m.done ? "Done: " : "Not done yet: "}</span>
                    {m.title}
                    {m.done && m.doneOn ? (
                      <span className="text-sm text-ink-muted">
                        {" "}
                        (done{" "}
                        <time dateTime={toDate(m.doneOn).toISOString()}>
                          {formatDate(m.doneOn)}
                        </time>
                        )
                      </span>
                    ) : null}
                    {p.weighted ? (
                      <span className="text-sm text-ink-muted">
                        {" "}
                        {Math.round(p.shares[i])}% of the work
                      </span>
                    ) : null}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </details>
      )}
    </div>
  );
}

type ActionTallyProps = {
  /** Each action taken (letters, meetings, petitions). Newest last or first; order doesn't matter. */
  actions: readonly { title: string; date: Date | string }[];
  /** "lg" paints the count; "sm" matches a small progress bar in lists. */
  size?: "lg" | "sm";
  className?: string;
};

/**
 * Advocating projects can only be delivered by government, so they show
 * the actions taken instead of a progress bar.
 */
export function ActionTally({ actions, size = "lg", className }: ActionTallyProps) {
  const sorted = [...actions].sort((a, b) => toDate(b.date).getTime() - toDate(a.date).getTime());
  const last = sorted[0];
  const count = sorted.length;

  return (
    <div className={cx("w-full", className)}>
      <p className={cx("flex flex-wrap items-baseline", size === "lg" ? "gap-x-3" : "gap-x-1.5")}>
        <span className={size === "lg" ? "paint text-5xl text-data" : "font-bold text-data"}>
          {count}
        </span>{" "}
        <span className={size === "lg" ? "text-base" : "text-sm"}>
          {count === 1 ? "action" : "actions"} taken
          {last ? (
            <>
              , last one{" "}
              <time dateTime={toDate(last.date).toISOString()}>{formatShortDate(last.date)}</time>
            </>
          ) : null}
        </span>
      </p>
      {count > 0 ? (
        <details className="group mt-2 border-y border-rule-soft">
          <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 py-1 font-semibold text-action hover:text-action-hover">
            See every action
            <ChevronRightIcon className="shrink-0 transition-transform duration-[var(--dur-base)] ease-out group-open:rotate-90" />
          </summary>
          <ol className="space-y-1.5 pb-3">
            {sorted.map((a, i) => (
              <li key={i} className="flex gap-3">
                <time
                  className="w-16 shrink-0 text-sm text-ink-muted tabular-nums"
                  dateTime={toDate(a.date).toISOString()}
                >
                  {formatShortDate(a.date)}
                </time>
                <span>{a.title}</span>
              </li>
            ))}
          </ol>
        </details>
      ) : null}
    </div>
  );
}
