import { Banner } from "@/components/ui";

/** Said at the top of pages whose words come from the draft manifesto, which may change. */
export function DraftNotice({ what = "This page" }: { what?: string }) {
  return (
    <Banner variant="info" title="Draft manifesto" className="mb-8">
      {what} comes from the draft manifesto of 25 November 2026. It may still change, and every
      change will be listed openly. Boxes marked &ldquo;To do&rdquo; are still being worked on.
    </Banner>
  );
}
