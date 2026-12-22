import { ButtonLink, EmptyState } from "@/components/ui";

/**
 * What a missing page says. Many pages are still being built, so say that plainly rather
 * than "error". Shown by app/not-found.tsx (with its own frame) and by
 * app/(site)/not-found.tsx (inside the public frame the (site) layout already draws).
 */
export function NotFoundContent() {
  return (
    <>
      <h1 className="text-3xl font-bold">This page isn&apos;t here yet</h1>
      <EmptyState
        className="mt-6"
        title="Nothing at this address"
        action={<ButtonLink href="/">Go to the home page</ButtonLink>}
      >
        The site is still being built, so this page may be on its way. If you followed a link, check
        that it was copied in full.
      </EmptyState>
    </>
  );
}
