import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { BIG_TEXT_BOOT_SCRIPT } from "@/lib/design/big-text";
import { pageMetadata } from "@/lib/metadata";
import { SITE, siteUrl } from "@/lib/site";
import "./globals.css";

/*
 * The one downloaded face: Schibsted Grotesk, self-hosted, for names, headings and big
 * figures only; everything you read is in the phone's own system font. `.display` uses
 * one weight, so the file is fixed at 800 and cut to basic Latin, the accents headings use
 * (É È Ò à ç è é ê ò ô), dashes, curly quotes, bullet and ellipsis, without unused
 * alternates (subset-font / harfbuzz, noLayoutClosure): 12 KB on slow data.
 * Another weight or script needs a new file, not a CSS change. OFL: app/fonts/OFL.txt.
 */
const displayFont = localFont({
  src: "./fonts/schibsted-grotesk-800.woff2",
  variable: "--font-schibsted",
  weight: "800",
  display: "swap",
});

// Defaults for every page. No canonical here: each content page sets its own through
// pageMetadata(), so a page that forgets can never claim to be the home page.
const defaults = { ...pageMetadata({ path: "/" }), alternates: undefined };

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  ...defaults,
  title: {
    default: `${SITE.name}: ${SITE.slogan}`,
    template: `%s | ${SITE.name}`,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0d2240",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-text is set before paint by the boot script, so React may see it differ.
    <html lang="en" data-brand="campaign" className={displayFont.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: BIG_TEXT_BOOT_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
