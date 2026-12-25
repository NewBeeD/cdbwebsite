import { PromiseStatusBadge, SampleTag, Tag } from "@/components/ui";
import { ChevronRightIcon } from "@/components/ui/icons";
import NextLink from "@/components/ui/NextLink";
import { getPlan } from "@/content/manifesto";
import { formatDate } from "@/lib/dates";
import { isPlanSlug } from "@/lib/manifesto";
import {
  historyLines,
  PROMISE_STATUS_MEANINGS,
  PROMISE_STATUSES,
  promisePlace,
} from "@/lib/promises";
import type { PublicPromise } from "@/lib/promises.server";
import { cx } from "@/lib/cx";

const SMALL_LINK =
  "inline-flex min-h-11 items-center text-sm font-medium text-action underline underline-offset-[0.2em] hover:text-action-hover sm:min-h-0";

/**
 * Promises as a plain list: each with its status (and reason), its plan and project, and
 * its full history on tap. No script: the history is a <details>.
 */
export function PromiseList({
  promises,
  syndicate = false,
  showPlace = false,
  showPlan = true,
  headingLevel,
}: {
  promises: readonly PublicPromise[];
  /** Every promise here is a Syndicate commitment (its group on Dublanc's page). */
  syndicate?: boolean;
  /** Say which village each promise is for (the tracker, where villages are mixed). */
  showPlace?: boolean;
  showPlan?: boolean;
  /** Give each promise a heading of this level (the tracker); otherwise plain text. */
  headingLevel?: 2 | 3;
}) {
  return (
    <ul className="divide-y-2 divide-rule-soft border-y-2 border-rule-soft">
      {promises.map((p) => (
        <PromiseItem
          key={p.slug}
          promise={p}
          syndicate={syndicate || p.syndicate}
          showPlace={showPlace}
          showPlan={showPlan}
          headingLevel={headingLevel}
        />
      ))}
    </ul>
  );
}

function PromiseItem({
  promise: p,
  syndicate,
  showPlace,
  showPlan,
  headingLevel,
}: {
  promise: PublicPromise;
  syndicate: boolean;
  showPlace: boolean;
  showPlan: boolean;
  headingLevel?: 2 | 3;
}) {
  const plan = showPlan && p.planSlug && isPlanSlug(p.planSlug) ? getPlan(p.planSlug) : null;
  const history = historyLines(p.history);
  const Title = headingLevel ? (`h${headingLevel}` as const) : "p";
  return (
    <li id={`promise-${p.slug}`} className="flex scroll-mt-4 flex-col gap-2 py-4">
      <Title className="flex flex-wrap items-center gap-x-2 gap-y-1 text-lg leading-snug font-bold text-balance">
        {p.title}
        {syndicate ? <Tag>Syndicate commitment</Tag> : null}
        {p.isSample ? <SampleTag /> : null}
      </Title>
      {p.detail ? <p className="max-w-[60ch] text-pretty">{p.detail}</p> : null}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <PromiseStatusBadge status={p.status} />
        {showPlace ? <span className="text-sm text-ink-muted">{promisePlace(p)}</span> : null}
      </div>
      {p.reason ? (
        <p className="max-w-[60ch] text-pretty">
          <span className="font-semibold">
            {p.status === "changed" ? "Why: " : "What's happened: "}
          </span>
          {p.reason}
        </p>
      ) : null}
      {p.project || plan ? (
        <p className="flex flex-col gap-x-5 sm:flex-row sm:flex-wrap">
          {p.project ? (
            <NextLink href={`/projects/${p.project.slug}`} className={SMALL_LINK}>
              <span className="sr-only">{p.title}: </span>Project: {p.project.name}
            </NextLink>
          ) : null}
          {plan ? (
            <NextLink href={`/plan/${plan.slug}`} className={SMALL_LINK}>
              <span className="sr-only">{p.title}: </span>Plan {plan.number}: {plan.title}
            </NextLink>
          ) : null}
        </p>
      ) : null}
      {history.length > 0 ? (
        <details className="group">
          <summary className="inline-flex min-h-11 cursor-pointer items-center gap-1 text-sm font-semibold text-action hover:text-action-hover">
            <ChevronRightIcon
              size={16}
              className="shrink-0 transition-transform duration-[var(--dur-base)] ease-out group-open:rotate-90"
            />
            History
            <span className="font-normal text-ink-muted">
              ({history.length} {history.length === 1 ? "entry" : "entries"})
            </span>
            <span className="sr-only">: {p.title}</span>
          </summary>
          <ol className="mt-1 space-y-2 border-s-2 border-rule-soft ps-4 text-sm">
            {history.map((h) => (
              <li key={h.at.toISOString()}>
                <time dateTime={h.at.toISOString()} className="font-semibold">
                  {formatDate(h.at)}
                </time>
                {h.lines.map((line, i) => (
                  <p key={i} className="max-w-[60ch] text-pretty">
                    {line}
                  </p>
                ))}
              </li>
            ))}
          </ol>
        </details>
      ) : null}
    </li>
  );
}

/** "What the labels mean" for promises. Opens on tap, no script. */
export function PromiseStatusKey({ className }: { className?: string }) {
  return (
    <details className={cx("group border-y-2 border-rule-soft", className)}>
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 py-1 font-semibold text-action hover:text-action-hover">
        What the labels mean
        <ChevronRightIcon className="shrink-0 transition-transform duration-[var(--dur-base)] ease-out group-open:rotate-90" />
      </summary>
      <dl className="grid gap-3 pb-4 sm:grid-cols-2">
        {PROMISE_STATUSES.map((s) => (
          <div key={s}>
            <dt>
              <PromiseStatusBadge status={s} />
            </dt>
            <dd className="mt-1 ps-9 text-sm text-pretty text-ink-muted">
              {PROMISE_STATUS_MEANINGS[s]}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
