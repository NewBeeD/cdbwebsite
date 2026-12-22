import type { Metadata } from "next";
import { PublicFrame } from "@/components/site";
import { NotFoundContent } from "@/components/site/NotFoundContent";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

// For addresses outside any route (no layout of ours around it), so it brings the frame.
export default function NotFound() {
  return (
    <PublicFrame>
      <NotFoundContent />
    </PublicFrame>
  );
}
