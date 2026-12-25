import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import { CompletedIcon, ErrorIcon, InfoIcon, StormIcon, WarningIcon } from "./icons";

export type BannerVariant = "info" | "success" | "warning" | "error" | "emergency";

const STYLE: Record<Exclude<BannerVariant, "emergency">, string> = {
  // Info and success take the page's own brand colours, so the Fund never shows campaign blue.
  info: "bg-ground-2 text-ink border-night",
  success: "bg-ground-2 text-ink border-night",
  warning: "bg-[var(--f-warning-bg)] text-[var(--f-warning-fg)] border-[var(--f-warning-rule)]",
  error: "bg-[var(--f-error-bg)] text-[var(--f-error-fg)] border-[var(--f-error-rule)]",
};

const ICON = {
  info: InfoIcon,
  success: CompletedIcon,
  warning: WarningIcon,
  error: ErrorIcon,
  emergency: StormIcon,
} as const;

/** Spoken before the title, so the kind of notice never depends on colour or icon. */
const SPOKEN: Record<BannerVariant, string> = {
  info: "Note",
  success: "Done",
  warning: "Warning",
  error: "Problem",
  emergency: "Emergency",
};

type BannerProps = {
  variant?: BannerVariant;
  title: ReactNode;
  children?: ReactNode;
  /** A link or button shown under the message. */
  action?: ReactNode;
  className?: string;
};

/**
 * Notices. The emergency style is black and white with hazard bands:
 * the loudest thing on the site, readable in any light, and used only
 * when emergency mode is on.
 */
export function Banner({ variant = "info", title, children, action, className }: BannerProps) {
  const Icon = ICON[variant];

  if (variant === "emergency") {
    return (
      <section
        aria-label="Emergency notice"
        className={cx("bg-[var(--f-emergency-bg)] text-[var(--f-emergency-fg)]", className)}
      >
        <div className="hazard-edge" aria-hidden="true" />
        <div className="flex gap-3 px-4 py-4">
          <Icon size={28} className="mt-0.5 shrink-0" />
          <div className="min-w-0 [&_a]:text-white [&_a]:underline">
            <p className="display text-2xl leading-none">
              <span className="sr-only">{SPOKEN.emergency}: </span>
              {title}
            </p>
            {children ? <div className="mt-2 text-base">{children}</div> : null}
            {action ? <div className="mt-3">{action}</div> : null}
          </div>
        </div>
        <div className="hazard-edge" aria-hidden="true" />
      </section>
    );
  }

  return (
    <div
      role={variant === "error" ? "alert" : undefined}
      className={cx("flex gap-3 rounded-md border px-4 py-3", STYLE[variant], className)}
    >
      <Icon size={22} className="mt-0.5 shrink-0" />
      <div className="min-w-0">
        <p className="font-bold">
          <span className="sr-only">{SPOKEN[variant]}: </span>
          {title}
        </p>
        {children ? <div className="mt-1">{children}</div> : null}
        {action ? <div className="mt-3">{action}</div> : null}
      </div>
    </div>
  );
}
