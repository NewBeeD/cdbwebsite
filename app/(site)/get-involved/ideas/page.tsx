import type { Metadata } from "next";
import { IdeaForm } from "@/components/get-involved/IdeaForm";
import { PageFoot, PageHeader } from "@/components/site";
import { Link } from "@/components/ui";
import { GET_INVOLVED_PATH, IDEAS_PATH } from "@/lib/get-involved";
import { pageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";
import { turnstileConfig } from "@/lib/turnstile";

export const metadata: Metadata = pageMetadata({
  title: "Send an idea",
  description:
    "The ideas box for Colihaut, Dublanc (including Syndicate) and Bioche: what should we fix next?",
  path: IDEAS_PATH,
});

/** When the words on this page last changed. Update it when you edit the copy. */
const COPY_UPDATED = "2026-12-25";

/** Send an idea (plan, section 11). The form is in the static shell, so it works without JavaScript. */
export default function IdeasPage() {
  const turnstile = turnstileConfig();
  return (
    <>
      <PageHeader
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Get involved", href: GET_INVOLVED_PATH },
          { label: "Send an idea" },
        ]}
        title="Send an idea"
        lead="What should we fix next? Send your idea for the constituency. Your name is optional."
      />

      <div className="grid gap-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-label="The form">
          <IdeaForm turnstileSiteKey={turnstile.enabled ? turnstile.siteKey : null} />
        </section>

        <aside
          aria-labelledby="next-title"
          className="flex flex-col gap-3 lg:sticky lg:top-4 lg:self-start"
        >
          <h2 id="next-title" className="text-xl font-bold">
            What happens next
          </h2>
          <ol className="list-decimal space-y-2 ps-5">
            <li>The team reads every idea.</li>
            <li>
              The ones we take up become projects, and show on the Projects page with their
              progress.
            </li>
            <li>If you left a number, we may call to talk it over.</li>
          </ol>
          <p className="text-sm text-ink-muted">
            What we keep and why: the <Link href="/policies/privacy">privacy policy</Link>.
          </p>
        </aside>
      </div>

      <PageFoot
        path={IDEAS_PATH}
        shareText={`Send an idea: ${SITE.name}`}
        contentUpdated={COPY_UPDATED}
      />
    </>
  );
}
