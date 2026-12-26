import type { Metadata } from "next";
import { VolunteerForm } from "@/components/get-involved/VolunteerForm";
import { PageFoot, PageHeader } from "@/components/site";
import { Link } from "@/components/ui";
import { GET_INVOLVED_PATH, VOLUNTEER_PATH } from "@/lib/get-involved";
import { pageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";
import { turnstileConfig } from "@/lib/turnstile";

export const metadata: Metadata = pageMetadata({
  title: "Volunteer",
  description:
    "Sign up to volunteer in Colihaut, Dublanc (including Syndicate) or Bioche: building, cooking, coaching, tech, driving or teaching.",
  path: VOLUNTEER_PATH,
});

/** When the words on this page last changed. Update it when you edit the copy. */
const COPY_UPDATED = "2026-12-25";

/** Volunteer (plan, section 11). The form is in the static shell, so it works without JavaScript. */
export default function VolunteerPage() {
  const turnstile = turnstileConfig();
  return (
    <>
      <PageHeader
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Get involved", href: GET_INVOLVED_PATH },
          { label: "Volunteer" },
        ]}
        title="Volunteer"
        lead="Tell us what you can do and when you are free. Every pair of hands helps, for an hour or a whole day."
      />

      <div className="grid gap-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-label="The form">
          <VolunteerForm turnstileSiteKey={turnstile.enabled ? turnstile.siteKey : null} />
        </section>

        <aside
          aria-labelledby="next-title"
          className="flex flex-col gap-3 lg:sticky lg:top-4 lg:self-start"
        >
          <h2 id="next-title" className="text-xl font-bold">
            What happens next
          </h2>
          <ol className="list-decimal space-y-2 ps-5">
            <li>Someone from the team calls or messages you, usually within a week.</li>
            <li>We match you with a day of work that fits what you can do.</li>
            <li>
              If you agree, we thank you by name on the project page. If not, you are counted, never
              named.
            </li>
          </ol>
          <p className="text-sm text-ink-muted">
            What we keep and why: the <Link href="/policies/privacy">privacy policy</Link>.
          </p>
        </aside>
      </div>

      <PageFoot
        path={VOLUNTEER_PATH}
        shareText={`Volunteer: ${SITE.name}`}
        contentUpdated={COPY_UPDATED}
      />
    </>
  );
}
