import type { Metadata } from "next";
import { NotFoundContent } from "@/components/site/NotFoundContent";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

// notFound() from a public page (e.g. an unknown plan) lands here, inside the (site)
// layout's frame, so the header and footer aren't drawn twice.
export default function SiteNotFound() {
  return <NotFoundContent />;
}
