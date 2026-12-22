import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import { FolderIcon } from "./icons";

type EmptyStateProps = {
  title: ReactNode;
  /** Say why it is empty and what will appear here, not just "nothing here". */
  children: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
};

/** An honest empty space: a dashed outline where content will be painted in. */
export function EmptyState({ title, children, icon, action, className }: EmptyStateProps) {
  return (
    <div
      className={cx(
        "flex flex-col items-start gap-2 rounded-md border-2 border-dashed border-rule px-4 py-6",
        className,
      )}
    >
      <span className="text-ink-muted">{icon ?? <FolderIcon size={28} />}</span>
      <p className="text-lg font-bold">{title}</p>
      <div className="max-w-[60ch] text-ink-muted">{children}</div>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
