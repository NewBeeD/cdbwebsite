import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

/**
 * The bar that stays at the bottom of a content page on a phone: the
 * "Last updated" stamp and the share action, always in reach of a thumb.
 * Sticks within its parent, so it leaves when the page's content ends.
 */
export function StickyFoot({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cx(
        "sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2",
        "border-t-2 border-hull bg-ground px-4 py-2.5 shadow-lift-up",
        className,
      )}
    >
      {children}
    </div>
  );
}
