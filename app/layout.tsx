import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { BIG_TEXT_BOOT_SCRIPT } from "@/lib/design/big-text";
import "./globals.css";

/*
 * The one downloaded face: Big Shoulders Display (variable, Latin subset,
 * self-hosted). It paints names, project codes and big numbers only;
 * everything you read is in the phone's own system font.
 */
const paintFont = localFont({
  src: "./fonts/big-shoulders-display-latin.woff2",
  variable: "--font-big-shoulders",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Danphil Daniel: Less talk. More service.",
    template: "%s | Danphil Daniel",
  },
  description:
    "Every project, the plan, and every dollar raised and spent, for Colihaut, Dublanc (including Syndicate) and Bioche.",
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
