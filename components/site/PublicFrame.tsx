import type { ReactNode } from "react";
import { EmergencyBanner } from "./EmergencyBanner";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

/**
 * The frame every public page shares (and the not-found page). The header and footer are
 * static, so they show at once on a weak connection; the emergency notice streams in above
 * them only when it's on.
 */
export function PublicFrame({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 bg-ground px-4 py-3 font-semibold text-action underline focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Skip to the main content
      </a>
      <EmergencyBanner />
      <SiteHeader />
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 focus:outline-none"
      >
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
