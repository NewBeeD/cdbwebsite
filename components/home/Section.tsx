import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

/**
 * A home-page section: a plain heading (system sans, not paint), an optional line under it
 * (a Kwéyòl touch or a short note), and its content. Labelled by its heading for screen
 * readers moving section by section.
 */
export function HomeSection({
  id,
  title,
  sub,
  action,
  className,
  children,
}: {
  id: string;
  title: ReactNode;
  sub?: ReactNode;
  /** A link beside the heading on wide screens, under it on phones. */
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={`${id}-title`} className={cx("flex scroll-mt-4 flex-col", className)}>
      <div className="mb-4 flex min-h-11 flex-wrap items-end justify-between gap-x-6 gap-y-1">
        <div>
          <h2 id={`${id}-title`} className="text-2xl font-bold text-balance">
            {title}
          </h2>
          {sub ? <p className="mt-0.5 text-ink-muted">{sub}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Said in place of a section when the database can't be reached. Calm, and honest. */
export function SectionUnavailable({ what }: { what: string }) {
  return (
    <p className="rounded-md border-2 border-dashed border-rule px-4 py-4 text-ink-muted">
      The {what} couldn&rsquo;t be loaded just now. Please try again in a few minutes.
    </p>
  );
}

/** Holds a section's place while its data streams in, so the page doesn't jump. */
export function SectionLoading({ what, className }: { what: string; className?: string }) {
  return (
    <p
      className={cx(
        "flex items-center rounded-md border-2 border-dashed border-rule-soft px-4 text-ink-muted",
        className,
      )}
    >
      Loading the {what}…
    </p>
  );
}
