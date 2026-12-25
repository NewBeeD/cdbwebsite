import NextLink from "./NextLink";
import { cx } from "@/lib/cx";

export type TabItem = {
  href: string;
  label: string;
  current?: boolean;
  count?: number;
  /** A plain link (full page load), for a page outside the app such as /emergency. */
  plain?: boolean;
};

type TabsProps = {
  /** Names the group for screen readers, e.g. "Money buckets". */
  label: string;
  items: readonly TabItem[];
  className?: string;
};

/**
 * Tabs as links: each tab is its own URL, so it can be shared on WhatsApp,
 * works without JavaScript, and loads only what it shows. The current tab
 * carries a night-blue underline, bold text and aria-current.
 */
export function Tabs({ label, items, className }: TabsProps) {
  return (
    <nav aria-label={label} className={cx("w-full", className)}>
      {/* Each tab carries its own piece of the rule, and the last item stretches it to the edge,
          so when the tabs wrap on a narrow phone every row still sits on a rule. */}
      <ul className="flex flex-wrap">
        {items.map((t) => {
          const Anchor = t.plain ? "a" : NextLink;
          return (
            <li key={t.href} className="border-b-2 border-rule-soft pe-1">
              <Anchor
                href={t.href}
                aria-current={t.current ? "page" : undefined}
                className={cx(
                  "-mb-0.5 inline-flex min-h-12 items-center gap-2 border-b-4 px-3 text-base no-underline",
                  "transition-colors duration-[var(--dur-fast)] ease-out",
                  t.current
                    ? "border-night font-bold text-ink"
                    : "border-transparent font-medium text-ink-muted hover:border-rule hover:text-ink",
                )}
              >
                {t.label}
                {typeof t.count === "number" ? (
                  <span className="rounded-sm bg-ground-2 px-1.5 text-sm text-ink tabular-nums">
                    {t.count}
                  </span>
                ) : null}
              </Anchor>
            </li>
          );
        })}
        <li aria-hidden="true" className="flex-1 border-b-2 border-rule-soft" />
      </ul>
    </nav>
  );
}
