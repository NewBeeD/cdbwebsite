import type { Metadata } from "next";
import { ButtonLink, EmptyState } from "@/components/ui";
import { PublicFrame } from "@/components/site";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

// Many pages are still being built, so say that plainly rather than "error".
export default function NotFound() {
  return (
    <PublicFrame>
      <h1 className="text-3xl font-bold">This page isn&apos;t here yet</h1>
      <EmptyState
        className="mt-6"
        title="Nothing at this address"
        action={<ButtonLink href="/">Go to the home page</ButtonLink>}
      >
        The site is still being built, so this page may be on its way. If you followed a link, check
        that it was copied in full.
      </EmptyState>
    </PublicFrame>
  );
}
