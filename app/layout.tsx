import type { Metadata, Viewport } from "next";
import "./globals.css";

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
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
