import NextLink from "next/link";
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";
import { cx } from "@/lib/cx";
import { SpinnerIcon } from "./icons";

export type ButtonVariant = "primary" | "secondary" | "quiet";
export type ButtonSize = "md" | "sm";

/**
 * Action paint is reserved for things you can press. Every size keeps
 * a touch target of at least 44px, also in big-text mode.
 */
export function buttonClasses(variant: ButtonVariant = "primary", size: ButtonSize = "md") {
  return cx(
    "inline-flex items-center justify-center gap-2 rounded-md border-2 font-semibold no-underline",
    "transition-[background-color,border-color,color,transform] duration-[var(--dur-fast)] ease-out",
    "active:translate-y-px",
    "aria-disabled:cursor-not-allowed aria-disabled:border-rule-soft aria-disabled:bg-ground-2 aria-disabled:text-ink-muted aria-disabled:active:translate-y-0",
    "disabled:cursor-not-allowed disabled:border-rule-soft disabled:bg-ground-2 disabled:text-ink-muted disabled:active:translate-y-0",
    size === "md" ? "min-h-12 px-5 py-2 text-base" : "min-h-11 px-4 py-1.5 text-sm",
    variant === "primary" &&
      "border-action bg-action text-on-action hover:border-action-hover hover:bg-action-hover",
    variant === "secondary" && "border-action bg-ground text-action hover:bg-ground-2",
    variant === "quiet" &&
      "border-transparent bg-transparent text-action underline hover:bg-ground-2",
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  /** Shows a spinner, keeps the label, and blocks repeat presses. */
  loading?: boolean;
};

export function Button({
  variant = "primary",
  size = "md",
  icon,
  loading = false,
  disabled,
  className,
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(buttonClasses(variant, size), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <SpinnerIcon className="motion-safe:animate-spin" /> : icon}
      {children}
    </button>
  );
}

type ButtonLinkProps = ComponentProps<typeof NextLink> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
};

/** A link that looks like a button (for navigation, not for actions). */
export function ButtonLink({
  variant = "primary",
  size = "md",
  icon,
  className,
  children,
  ...rest
}: ButtonLinkProps) {
  return (
    <NextLink className={cx(buttonClasses(variant, size), className)} {...rest}>
      {icon}
      {children}
    </NextLink>
  );
}
