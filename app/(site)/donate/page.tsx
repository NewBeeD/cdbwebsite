import type { Metadata } from "next";
import { Suspense } from "react";
import { DonateSteps } from "@/components/donate/Donate";
import { SectionLoading } from "@/components/home/Section";
import { Kweyol, PageFoot, PageHeader } from "@/components/site";
import { Link } from "@/components/ui";
import { KWEYOL } from "@/lib/kweyol";
import { pageMetadata } from "@/lib/metadata";
import { SITE, whatsAppChannelUrl } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Get involved / Donate",
  description:
    "Give to the campaign or to one project in Colihaut, Dublanc (including Syndicate) or Bioche. Every gift is shown on Every Dollar, named only if you agree.",
  path: "/donate",
});

/** When the words on this page last changed. Update it when you edit the copy. */
const COPY_UPDATED = "2026-12-25";

/**
 * Donate (plan, section 11): choose the campaign or one project, then give by bank
 * transfer or cash with a receipt. Online giving sits behind FEATURE_ONLINE_PAYMENTS
 * until a payment provider is chosen (lib/payments.ts).
 */
export default function DonatePage({ searchParams }: PageProps<"/donate">) {
  const whatsApp = whatsAppChannelUrl();
  return (
    <>
      <PageHeader
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Get involved", href: "/get-involved" },
          { label: "Donate" },
        ]}
        kicker={<Kweyol phrase={KWEYOL.thanks} />}
        title="Give, and see where it goes"
        lead="Every gift is shown on Every Dollar: what came in, and what it was spent on, with the receipts."
      />

      <Suspense fallback={<SectionLoading what="ways to give" className="min-h-96" />}>
        <DonateSteps searchParams={searchParams} />
      </Suspense>

      <section aria-labelledby="your-name-title" className="mt-10">
        <h2 id="your-name-title" className="text-2xl font-bold">
          Your name, only if you agree
        </h2>
        <p className="mt-2 max-w-[65ch] text-pretty">
          Your gift shows on Every Dollar as &ldquo;Anonymous donor&rdquo; unless you tell us we may
          show your name. Tell the treasurer when you give, or{" "}
          <Link href="/contact" prefetch={false}>
            send us a message
          </Link>
          . You can change your mind at any time.
        </p>
      </section>

      <section aria-labelledby="policy-title" className="mt-10 rounded-md bg-ground-2 px-4 py-4">
        <h2 id="policy-title" className="text-xl font-bold">
          Our donation policy, in short
        </h2>
        <p className="mt-2 max-w-[65ch] text-pretty">
          We accept gifts from people at home and abroad, and from businesses, which are always
          named. Large anonymous gifts have a limit, and companies that do business with the
          constituency are always shown by name, with a note. A gift for one project is spent only
          on that project; if the project is cancelled, you choose whether to move it or have it
          back. Campaign money and project gifts are kept in separate books, and two people sign off
          every entry. <Link href="/policies/donations">Read the full donation policy</Link>.
        </p>
      </section>

      <section aria-labelledby="other-ways-title" className="mt-10">
        <h2 id="other-ways-title" className="text-2xl font-bold">
          Other ways to help
        </h2>
        <ul className="mt-2 max-w-[65ch] list-disc space-y-1.5 pl-5">
          <li>
            Give your time on a project day:{" "}
            <Link href="/get-involved/volunteer">sign up to volunteer</Link>, or see what&rsquo;s on
            in <Link href="/events">Events</Link>.
          </li>
          <li>
            Give materials or the loan of a vehicle. They are shown at an estimated value.{" "}
            <Link href="/contact" prefetch={false}>
              Tell us what you can offer
            </Link>
            .
          </li>
          {whatsApp ? (
            <li>
              <Link href={whatsApp} external>
                Join the WhatsApp channel
              </Link>{" "}
              for news of each project.
            </li>
          ) : null}
        </ul>
      </section>

      <PageFoot
        path="/donate"
        shareText={`Give to a project and see where every dollar goes: ${SITE.name}`}
        sources={["projects"]}
        contentUpdated={COPY_UPDATED}
      />
    </>
  );
}
