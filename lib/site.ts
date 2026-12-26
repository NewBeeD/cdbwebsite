/**
 * Site-wide facts and links in one place: the name, the lines, the menu, the policy
 * pages and the outside links (from env). Pages that don't exist yet are built by
 * later prompts at exactly these paths.
 */

export const SITE = {
  name: "Danphil Daniel",
  title: "UWP Candidate, Colihaut Constituency",
  slogan: "Less talk. More service.",
  secondaryLine: "Here to serve, not to be served.",
  villagesLine: "Still serving Colihaut, Dublanc (including Syndicate) and Bioche.",
  description:
    "Every project, the plan, and every dollar raised and spent, for Colihaut, Dublanc (including Syndicate) and Bioche.",
  /** Placeholder until the Fund's name is decided (see PRODUCT.md, open decisions). */
  fundName: "Constituency Development Fund",
} as const;

/** `plain`: a full page load (the emergency page is plain HTML, outside the app). */
export type NavItem = { href: string; label: string; plain?: boolean };

/** The main menu, in this order everywhere. */
export const MAIN_NAV: readonly NavItem[] = [
  { href: "/", label: "Home" },
  { href: "/plan", label: "The Plan" },
  { href: "/projects", label: "Projects" },
  { href: "/villages", label: "Villages" },
  { href: "/news", label: "News" },
  { href: "/every-dollar", label: "Every Dollar" },
  { href: "/events", label: "Events" },
  { href: "/about", label: "About" },
  // The Get involved page (Prompt 7.5) leads to Donate, volunteering, ideas and problems.
  { href: "/get-involved", label: "Get involved / Donate" },
  { href: "/contact", label: "Contact" },
];

/** The very light emergency page (plain HTML, no JavaScript): app/emergency/route.ts. */
export const EMERGENCY_HREF = "/emergency";

/** The menu: in emergency mode, the emergency page comes first. */
export function mainNav(emergency: boolean): readonly NavItem[] {
  return emergency
    ? [{ href: EMERGENCY_HREF, label: "Emergency", plain: true }, ...MAIN_NAV]
    : MAIN_NAV;
}

/** Policy pages (built as MDX in Prompt 3.5). */
export const POLICY_LINKS: readonly NavItem[] = [
  { href: "/policies/privacy", label: "Privacy" },
  { href: "/policies/donations", label: "Donation policy" },
  { href: "/policies/transparency", label: "Transparency promise" },
  { href: "/policies/terms", label: "Terms of use" },
  { href: "/policies/accessibility", label: "Accessibility" },
];

/** Where the Fund lives until it has its own site and domain. */
export const FUND_HREF = "/fund";

/** Is this menu item the page at `pathname` (or a page inside it)? */
export function isCurrentNav(href: string, pathname: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function cleanUrl(value: string | undefined): string | null {
  const v = value?.trim();
  if (!v) return null;
  try {
    const url = new URL(v);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/** The public base URL, without a trailing slash. */
export function siteUrl(): string {
  return (cleanUrl(process.env.NEXT_PUBLIC_SITE_URL) ?? "http://localhost:3000").replace(/\/$/, "");
}

/** An absolute URL for a path on this site, for share links and previews. */
export function absoluteUrl(path: string): string {
  return `${siteUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}

/** The WhatsApp channel invite link, or null while it isn't set. */
export function whatsAppChannelUrl(): string | null {
  return cleanUrl(process.env.NEXT_PUBLIC_WHATSAPP_CHANNEL_URL);
}

/** The Facebook page, or null while it isn't set. */
export function facebookUrl(): string | null {
  return cleanUrl(process.env.NEXT_PUBLIC_FACEBOOK_URL);
}

/**
 * The printable manifesto and brochure, served from public/docs.
 * TODO: replace the placeholder PDFs with the final files (keep these names, or update here).
 */
export const MANIFESTO_DOWNLOADS: readonly { href: string; label: string; note: string }[] = [
  { href: "/docs/manifesto.pdf", label: "The full manifesto", note: "PDF, placeholder" },
  { href: "/docs/brochure.pdf", label: "The brochure", note: "PDF, placeholder" },
];
