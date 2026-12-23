import { cx } from "@/lib/cx";
import { buttonClasses, type ButtonSize, type ButtonVariant } from "./Button";
import { WhatsAppIcon } from "./icons";

type ShareOnWhatsAppProps = {
  /** Absolute URL of the page being shared. */
  url: string;
  /** The message before the link, e.g. the page title. */
  text: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /**
   * On narrow phones (under 400px) the label shows "Share" beside the WhatsApp mark, so
   * it fits on one row with the date stamp. Screen readers still hear "Share on WhatsApp".
   */
  compact?: boolean;
  className?: string;
};

export function whatsAppShareHref(text: string, url: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`;
}

/** Opens WhatsApp with the page title and link ready to send. A plain link: no script. */
export function ShareOnWhatsApp({
  url,
  text,
  variant = "primary",
  size = "md",
  compact = false,
  className,
}: ShareOnWhatsAppProps) {
  return (
    <a
      href={whatsAppShareHref(text, url)}
      rel="noopener noreferrer"
      className={cx(buttonClasses(variant, size), className)}
    >
      <WhatsAppIcon size={22} />
      <span>
        Share<span className={compact ? "max-[399px]:sr-only" : undefined}> on WhatsApp</span>
      </span>
    </a>
  );
}
