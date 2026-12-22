import { Banner } from "@/components/ui";

/** Said at the top of any written page whose words are still SAMPLE text. */
export function SampleNotice({ what = "This page" }: { what?: string }) {
  return (
    <Banner variant="warning" title="Sample text, not final" className="mb-8">
      {what} shows how the page will be set out. The words are a sample until they are checked and
      approved, and the boxes marked &ldquo;To do&rdquo; or &ldquo;To confirm&rdquo; are still being
      worked on.
    </Banner>
  );
}
