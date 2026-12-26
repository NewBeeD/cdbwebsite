import type { Metadata } from "next";
import { ReportForm } from "@/components/get-involved/ReportForm";
import { PageFoot, PageHeader } from "@/components/site";
import { Link } from "@/components/ui";
import { GET_INVOLVED_PATH, REPORT_PATH } from "@/lib/get-involved";
import { ISSUES_PATH } from "@/lib/issues";
import { pageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";
import { turnstileConfig } from "@/lib/turnstile";

export const metadata: Metadata = pageMetadata({
  title: "Report a problem",
  description:
    "Report a broken road, a light out, a water or drain problem in Colihaut, Dublanc (including Syndicate) or Bioche. Your name is never shown.",
  path: REPORT_PATH,
});

/** When the words on this page last changed. Update it when you edit the copy. */
const COPY_UPDATED = "2026-12-25";

/** Report a problem (plan, section 11). The form is in the static shell, so it works without JavaScript. */
export default function ReportPage() {
  const turnstile = turnstileConfig();
  return (
    <>
      <PageHeader
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Get involved", href: GET_INVOLVED_PATH },
          { label: "Report a problem" },
        ]}
        title="Report a problem"
        lead="A broken road, a light out, a water problem? Tell us where, add a photo if you can, and we will take it to the people who can fix it."
      />

      <div className="grid gap-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-label="The form">
          <ReportForm turnstileSiteKey={turnstile.enabled ? turnstile.siteKey : null} />
        </section>

        <aside
          aria-labelledby="next-title"
          className="flex flex-col gap-3 lg:sticky lg:top-4 lg:self-start"
        >
          <h2 id="next-title" className="text-xl font-bold">
            What happens next
          </h2>
          <ol className="list-decimal space-y-2 ps-5">
            <li>We read it, usually within a few days, and may tidy the words.</li>
            <li>
              It goes on the public <Link href={ISSUES_PATH}>list of problems reported</Link>,
              without your name or number.
            </li>
            <li>
              We pass it to the people who can fix it, and the list shows who, and what happens.
            </li>
          </ol>
          <p className="text-sm text-ink-muted">
            What we keep and why: the <Link href="/policies/privacy">privacy policy</Link>.
          </p>
        </aside>
      </div>

      <PageFoot
        path={REPORT_PATH}
        shareText={`Report a problem: ${SITE.name}`}
        contentUpdated={COPY_UPDATED}
      />
    </>
  );
}
