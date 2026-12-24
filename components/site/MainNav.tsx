"use client";

import NextLink from "@/components/ui/NextLink";
import { usePathname } from "next/navigation";
import { Tabs } from "@/components/ui";
import { cx } from "@/lib/cx";
import { isCurrentNav, mainNav } from "@/lib/site";

/**
 * The main menu, as one list for the phone panel and as tabs on wide screens.
 * `pathname` is null in the static shell (before the URL is known): then nothing is
 * marked current, and the marked version streams in. In emergency mode the emergency page
 * comes first.
 */
export function NavLinks({
  layout,
  pathname,
  emergency = false,
}: {
  layout: "panel" | "tabs";
  pathname: string | null;
  emergency?: boolean;
}) {
  const current = (href: string) => pathname !== null && isCurrentNav(href, pathname);
  const items = mainNav(emergency);

  if (layout === "tabs") {
    return (
      <Tabs
        label="Main menu"
        items={items.map((item) => ({ ...item, current: current(item.href) }))}
      />
    );
  }

  return (
    <nav aria-label="Main menu">
      <ul className="divide-y-2 divide-rule-soft">
        {items.map((item) => {
          const here = current(item.href);
          const Anchor = item.plain ? "a" : NextLink;
          return (
            <li key={item.href}>
              <Anchor
                href={item.href}
                aria-current={here ? "page" : undefined}
                className={cx(
                  "flex min-h-12 items-center px-4 text-lg no-underline",
                  "transition-colors duration-[var(--dur-fast)] ease-out hover:bg-ground-2",
                  // The page you are on: tinted, bold and not underlined (it is not a way out).
                  here
                    ? "bg-ground-2 font-bold text-ink"
                    : "font-medium text-action underline decoration-[1.5px] underline-offset-[0.2em]",
                )}
              >
                {item.label}
              </Anchor>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The same links with the current page marked (reads the URL, so render it in Suspense). */
export function CurrentNavLinks({
  layout,
  emergency,
}: {
  layout: "panel" | "tabs";
  emergency: boolean;
}) {
  return <NavLinks layout={layout} pathname={usePathname()} emergency={emergency} />;
}
