import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "@/lib/cx";

type CardProps = HTMLAttributes<HTMLElement> & {
  /** Rendered as an <article> by default; use "div" when it isn't standalone content. */
  as?: "article" | "section" | "div" | "li";
  tone?: "ground" | "ground-2";
  /** A painted registration code (e.g. "BIO-01") set above the content. */
  code?: ReactNode;
};

/**
 * A ruled panel: 2px painted border, nearly square corners, no shadow.
 * Never nest one Card inside another.
 */
export function Card({
  as: Tag = "article",
  tone = "ground",
  code,
  className,
  children,
  ...rest
}: CardProps) {
  return (
    <Tag
      className={cx(
        "rounded-md border-2 border-rule-soft p-4",
        tone === "ground" ? "bg-ground" : "bg-ground-2",
        className,
      )}
      {...rest}
    >
      {code ? <div className="mb-2">{code}</div> : null}
      {children}
    </Tag>
  );
}
