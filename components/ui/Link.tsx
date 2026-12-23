import NextLink from "next/link";
import type { ComponentProps } from "react";
import { cx } from "@/lib/cx";
import { ExternalIcon } from "./icons";

type LinkProps = ComponentProps<typeof NextLink> & {
  /** Marks a link that leaves this site (adds an icon and spoken hint). */
  external?: boolean;
};

/**
 * The text-link paint, for a plain <a> (a jump to #entry-12, a file that opens in a new tab).
 * Without it the CSS reset leaves a bare <a> looking like ordinary text.
 */
export const LINK_CLASSES =
  "font-medium text-action underline decoration-[1.5px] underline-offset-[0.2em] hover:text-action-hover hover:decoration-[3px]";

/** Underlined text link in action paint. Always underlined: never colour alone. */
export function Link({ external = false, className, children, ...rest }: LinkProps) {
  return (
    <NextLink
      className={cx(LINK_CLASSES, "inline-flex items-baseline gap-1", className)}
      {...(external ? { rel: "noopener noreferrer" } : {})}
      {...rest}
    >
      {children}
      {external ? (
        <>
          <ExternalIcon size={14} className="self-center" />
          <span className="sr-only"> (opens another site)</span>
        </>
      ) : null}
    </NextLink>
  );
}
