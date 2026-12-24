import NextLink from "./NextLink";
import { cx } from "@/lib/cx";
import { ChevronRightIcon } from "./icons";

export type Crumb = { label: string; href?: string };

/** Where you are. The last crumb is the current page and is not a link. */
export function Breadcrumbs({ items, className }: { items: readonly Crumb[]; className?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={cx("text-sm", className)}>
      <ol className="flex flex-wrap items-center gap-x-1 gap-y-0.5">
        {items.map((c, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${c.label}-${i}`} className="flex items-center gap-1">
              {last || !c.href ? (
                <span
                  aria-current={last ? "page" : undefined}
                  className="py-2 font-semibold text-ink"
                >
                  {c.label}
                </span>
              ) : (
                <NextLink
                  href={c.href}
                  className="inline-flex min-h-11 items-center text-action underline underline-offset-[0.2em] hover:text-action-hover"
                >
                  {c.label}
                </NextLink>
              )}
              {!last ? <ChevronRightIcon size={14} className="text-ink-muted" /> : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
