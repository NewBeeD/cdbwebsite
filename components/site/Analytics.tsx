import { analyticsScript } from "@/lib/analytics";

/**
 * The privacy-friendly analytics script (lib/analytics.ts), deferred so it never holds up
 * the page. Renders nothing unless analytics is set up at build time.
 */
export function Analytics() {
  const script = analyticsScript();
  if (!script) return null;
  return <script defer src={script.src} {...script.attributes} />;
}
