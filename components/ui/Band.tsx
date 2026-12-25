import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

/**
 * The gunwale band: the hull colour with its pinstripe underneath.
 * Used for the masthead and for major section openers, never as decoration
 * around ordinary content.
 */
export function PaintedBand({
  as: Tag = "div",
  className,
  children,
}: {
  as?: "div" | "header" | "section";
  className?: string;
  children: ReactNode;
}) {
  return <Tag className={cx("band px-4 py-3", className)}>{children}</Tag>;
}

/**
 * A painted registration code, like the number on a fishing boat's bow:
 * "BIO-01" for the first Bioche project. Optional village name beside it.
 */
export function RegCode({
  code,
  place,
  size = "lg",
  className,
}: {
  code: string;
  place?: string;
  size?: "lg" | "sm";
  className?: string;
}) {
  return (
    <span className={cx("inline-flex items-baseline gap-2.5", className)}>
      <span
        className={cx(
          "paint border-b-4 border-data leading-[0.9] whitespace-nowrap text-data",
          size === "lg" ? "text-4xl" : "text-xl",
        )}
      >
        {code}
      </span>
      {place ? (
        <span className={cx("paint text-ink-muted", size === "lg" ? "text-xl" : "text-base")}>
          {place}
        </span>
      ) : null}
    </span>
  );
}
