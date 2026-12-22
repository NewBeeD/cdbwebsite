import { formatDate } from "@/lib/dates";
import type { PlanChange } from "@/lib/manifesto";

/**
 * Every change to a plan, newest first, always open on the page. If a promise changes,
 * the site says so here in plain words: that is what builds trust.
 */
export function ChangeHistory({
  changes,
  id = "changes",
}: {
  changes: readonly PlanChange[];
  id?: string;
}) {
  return (
    <section aria-labelledby={`${id}-title`} className="mt-12 border-t-2 border-rule-soft pt-6">
      <h2 id={`${id}-title`} className="text-2xl font-bold">
        Change history
      </h2>
      <p className="mt-1 text-ink-muted">
        When a promise on this page changes, the change is listed here. Nothing is changed quietly.
      </p>
      <ol className="mt-4 space-y-3">
        {changes.map((c, i) => (
          <li key={`${c.date}-${i}`} className="grid gap-x-4 sm:grid-cols-[10rem_minmax(0,1fr)]">
            <time dateTime={c.date} className="font-semibold">
              {formatDate(c.date)}
            </time>
            <p className="max-w-[60ch] text-pretty">{c.change}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
