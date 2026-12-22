import { StatusBadge } from "@/components/ui";
import { ChevronRightIcon } from "@/components/ui/icons";
import { cx } from "@/lib/cx";
import { PROJECT_STATUSES, STATUS_MEANINGS } from "@/lib/design/status";

/** "What the labels mean": every status with one plain sentence. Opens on tap, no script. */
export function StatusKey({ className }: { className?: string }) {
  return (
    <details className={cx("group border-y-2 border-rule-soft", className)}>
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 py-1 font-semibold text-action hover:text-action-hover">
        What the labels mean
        <ChevronRightIcon className="shrink-0 transition-transform duration-[var(--dur-base)] ease-out group-open:rotate-90" />
      </summary>
      <dl className="grid gap-3 pb-4 sm:grid-cols-2">
        {PROJECT_STATUSES.map((s) => (
          <div key={s}>
            <dt>
              <StatusBadge status={s} />
            </dt>
            <dd className="mt-1 ps-9 text-sm text-pretty text-ink-muted">{STATUS_MEANINGS[s]}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
