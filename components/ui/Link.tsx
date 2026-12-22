import NextLink from "next/link";
import type { ComponentProps } from "react";
import { cx } from "@/lib/cx";
import { ExternalIcon } from "./icons";

type LinkProps = ComponentProps<typeof NextLink> & {
  /** Marks a link that leaves this site (adds an icon and spoken hint). */
  external?: boolean;
};

/** Underlined text link in action paint. Always underlined: never colour alone. */
export function Link({ external = false, className, children, ...rest }: LinkProps) {
  return (
    <NextLink
      className={cx(
        "font-medium text-action underline decoration-[1.5px] underline-offset-[0.2em]",
        "hover:text-action-hover hover:decoration-[3px]",
        "inline-flex items-baseline gap-1",
        className,
      )}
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
