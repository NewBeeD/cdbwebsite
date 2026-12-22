import type { ReactNode } from "react";
import { Tag } from "@/components/ui";
import { CameraIcon } from "@/components/ui/icons";
import { cx } from "@/lib/cx";

/**
 * Honest gaps in written content. While the real words aren't ready, the page says so
 * plainly instead of guessing: a TODO box for missing detail, and a TODO-CONFIRM mark on
 * any fact that Danphil still has to check. Both are visible on purpose.
 */

/** Detail still to be written or decided, e.g. a cost or a policy choice. */
export function Todo({ children }: { children: ReactNode }) {
  return (
    <div
      role="note"
      className="my-4 rounded-md border-2 border-dashed border-[var(--f-warning-rule)] bg-[var(--f-warning-bg)] px-3 py-2 text-[var(--f-warning-fg)]"
    >
      <Tag className="mb-1 border-[var(--f-warning-fg)]">To do</Tag>
      <div className="[&>p]:my-1">{children}</div>
    </div>
  );
}

/** A factual claim waiting for Danphil to confirm it. Wraps the claim itself. */
export function Confirm({ children }: { children: ReactNode }) {
  return (
    <span className="underline decoration-[var(--f-warning-rule)] decoration-dotted decoration-2 underline-offset-[0.25em]">
      {children}
      <span className="ms-1 inline-block rounded-sm bg-[var(--f-warning-bg)] px-1 align-[0.1em] text-xs font-semibold tracking-wide text-[var(--f-warning-fg)] uppercase no-underline">
        <span aria-hidden="true">To confirm</span>
        <span className="sr-only">(still to be confirmed)</span>
      </span>
    </span>
  );
}

/** Where a photo or a video goes once one with everyone's consent is chosen. */
export function MediaPlaceholder({
  kind = "photo",
  children,
  className,
}: {
  kind?: "photo" | "video";
  children: ReactNode;
  className?: string;
}) {
  return (
    <figure
      className={cx(
        "my-5 flex aspect-[16/9] max-w-xl flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed border-rule bg-ground-2 p-4 text-center text-ink-muted",
        className,
      )}
    >
      <CameraIcon size={32} />
      <figcaption className="max-w-[36ch] text-sm">
        <Tag className="mb-1">To do</Tag>
        <span className="block">
          {kind === "video" ? "A short video goes here: " : "A photo goes here: "}
          {children}
        </span>
      </figcaption>
    </figure>
  );
}
