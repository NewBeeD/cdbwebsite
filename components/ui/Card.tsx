import type { HTMLAttributes } from "react";
import { cx } from "@/lib/cx";

type CardProps = HTMLAttributes<HTMLElement> & {
  /** Rendered as an <article> by default; use "div" when it isn't standalone content. */
  as?: "article" | "section" | "div" | "li";
  tone?: "ground" | "ground-2";
};

/**
 * A plain panel: a 1px hairline border on white (or the pale record field), 8px corners, no shadow.
 * Never nest one Card inside another.
 */
export function Card({
  as: Tag = "article",
  tone = "ground",
  className,
  children,
  ...rest
}: CardProps) {
  return (
    <Tag
      className={cx(
        "rounded-md border border-rule-soft p-4",
        tone === "ground" ? "bg-ground" : "bg-ground-2",
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  );
}
