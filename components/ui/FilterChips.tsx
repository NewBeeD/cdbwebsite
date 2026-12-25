import NextLink from "./NextLink";
import { cx } from "@/lib/cx";
import { CompletedIcon } from "./icons";

export type FilterChip = { href: string; label: string; selected?: boolean; count?: number };

type FilterChipsProps = {
  /** Visible label for the group, e.g. "Village". */
  label: string;
  chips: readonly FilterChip[];
  className?: string;
};

/**
 * Filters as links (shareable, no JavaScript). A selected chip is filled
 * and shows a tick, so the choice reads without colour.
 */
export function FilterChips({ label, chips, className }: FilterChipsProps) {
  return (
    <div className={cx("w-full", className)} role="group" aria-label={label}>
      <p className="mb-2 text-sm font-semibold text-ink-muted" aria-hidden="true">
        {label}
      </p>
      <ul className="flex flex-wrap gap-2">
        {chips.map((c) => (
          <li key={c.href}>
            <NextLink
              href={c.href}
              aria-current={c.selected ? "true" : undefined}
              className={cx(
                "inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 px-4 text-sm font-semibold no-underline",
                "transition-colors duration-[var(--dur-fast)] ease-out",
                c.selected
                  ? "border-action bg-action text-on-action hover:bg-action-hover"
                  : "border-rule bg-ground text-ink hover:border-action hover:text-action",
              )}
            >
              {c.selected ? <CompletedIcon size={16} /> : null}
              {c.label}
              {typeof c.count === "number" ? (
                <span className="font-normal tabular-nums">({c.count})</span>
              ) : null}
              {c.selected ? <span className="sr-only">(selected)</span> : null}
            </NextLink>
          </li>
        ))}
      </ul>
    </div>
  );
}
