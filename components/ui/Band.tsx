import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

/**
 * The night-blue band: the masthead, and the foot of the home portrait it runs into.
 * A flat field with white letters, no stripe and no shadow. Never a box around
 * ordinary content.
 */
export function Band({
  as: Tag = "div",
  className,
  children,
}: {
  as?: "div" | "header" | "section";
  className?: string;
  children: ReactNode;
}) {
  return <Tag className={cx("band px-4 py-2.5", className)}>{children}</Tag>;
}
