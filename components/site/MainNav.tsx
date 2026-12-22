"use client";

import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { Tabs } from "@/components/ui";
import { cx } from "@/lib/cx";
import { isCurrentNav, MAIN_NAV } from "@/lib/site";

/**
 * The main menu, as one list for the phone panel and as tabs on wide screens.
 * `pathname` is null in the static shell (before the URL is known): then nothing is
 * marked current, and the marked version streams in.
 */
export function NavLinks({
  layout,
  pathname,
}: {
  layout: "panel" | "tabs";
  pathname: string | null;
}) {
  const current = (href: string) => pathname !== null && isCurrentNav(href, pathname);

  if (layout === "tabs") {
    return (
      <Tabs
        label="Main menu"
        items={MAIN_NAV.map((item) => ({ ...item, current: current(item.href) }))}
      />
    );
  }

  return (
    <nav aria-label="Main menu">
      <ul className="divide-y-2 divide-rule-soft">
        {MAIN_NAV.map((item) => {
          const here = current(item.href);
          return (
            <li key={item.href}>
              <NextLink
                href={item.href}
                aria-current={here ? "page" : undefined}
                className={cx(
                  "flex min-h-12 items-center border-l-4 px-4 text-lg no-underline",
                  "transition-colors duration-[var(--dur-fast)] ease-out hover:bg-ground-2",
                  here
                    ? "border-hull font-bold text-ink"
                    : "border-transparent font-medium text-action underline decoration-[1.5px] underline-offset-[0.2em]",
                )}
              >
                {item.label}
              </NextLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The same links with the current page marked (reads the URL, so render it in Suspense). */
export function CurrentNavLinks({ layout }: { layout: "panel" | "tabs" }) {
  return <NavLinks layout={layout} pathname={usePathname()} />;
}
