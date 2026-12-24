import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { BIG_TEXT_BOOT_SCRIPT } from "@/lib/design/big-text";
import { pageMetadata } from "@/lib/metadata";
import { SITE, siteUrl } from "@/lib/site";
import "./globals.css";

/*
 * The one downloaded face: Big Shoulders Display, self-hosted. It paints names,
 * project codes and big numbers only; everything you read is in the phone's own
 * system font. `.paint` uses one weight, so the file is the variable font fixed
 * at 800 and cut to Latin-1 plus dashes, quotes, bullet, ellipsis and euro
 * (subset-font / harfbuzz, wght=800): 12 KB instead of 35 KB on slow data.
 * Another weight or script needs a new file, not a CSS change.
 */
const paintFont = localFont({
  src: "./fonts/big-shoulders-display-800.woff2",
  variable: "--font-big-shoulders",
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
  themeColor: "#0f2a47",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-text is set before paint by the boot script, so React may see it differ.
    <html lang="en" data-brand="campaign" className={paintFont.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: BIG_TEXT_BOOT_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
