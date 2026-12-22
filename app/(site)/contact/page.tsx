import type { Metadata } from "next";
import { ContactForm } from "@/components/contact/ContactForm";
import { Todo } from "@/components/content/Marks";
import { Kweyol, PageFoot, PageHeader } from "@/components/site";
import { Link } from "@/components/ui";
import { REPLY_PROMISE } from "@/lib/contact";
import { KWEYOL } from "@/lib/kweyol";
import { pageMetadata } from "@/lib/metadata";
import { facebookUrl, SITE, whatsAppChannelUrl } from "@/lib/site";
import { turnstileConfig } from "@/lib/turnstile";

export const metadata: Metadata = pageMetadata({
  title: "Contact",
  description: `Send Danphil Daniel a message, a question about a money entry, or an event for the list. ${REPLY_PROMISE}`,
  path: "/contact",
});

/** When the words on this page last changed. Update it when you edit the copy. */
const COPY_UPDATED = "2026-12-22";

/**
 * Contact (plan, section 15): the form (saved privately and emailed to the admin, with
 * spam protection), other ways to reach us, and how fast we reply. "Question about a
 * transaction?" links arrive as /contact?ref=<entry number>.
 */
export default function ContactPage() {
  const turnstile = turnstileConfig();
  const whatsApp = whatsAppChannelUrl();
  const facebook = facebookUrl();
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Contact" }]}
        kicker={<Kweyol phrase={KWEYOL.greeting} />}
        title="Contact"
        lead={`A question, an idea, a problem in your village, or something on Every Dollar you want explained. ${REPLY_PROMISE}`}
      />

      <div className="grid gap-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="form-title">
          <h2 id="form-title" className="mb-4 text-2xl font-bold">
            Send a message
          </h2>
          <ContactForm turnstileSiteKey={turnstile.enabled ? turnstile.siteKey : null} />
        </section>

        <aside aria-labelledby="other-ways-title" className="flex flex-col gap-6">
          <section>
            <h2 id="other-ways-title" className="mb-2 text-xl font-bold">
              Other ways to reach us
            </h2>
            <ul className="space-y-2">
              {whatsApp ? (
                <li>
                  <Link href={whatsApp} external>
                    The WhatsApp channel
                  </Link>{" "}
                  for news.
                </li>
              ) : null}
              {facebook ? (
                <li>
                  <Link href={facebook} external>
                    Facebook
                  </Link>
                </li>
              ) : null}
            </ul>
            <Todo>Add the office WhatsApp number and email address, once confirmed.</Todo>
          </section>
          <section aria-labelledby="meet-title">
            <h2 id="meet-title" className="mb-2 text-xl font-bold">
              Meet Danphil
            </h2>
            <p>Talk in person, in your own village.</p>
            <Todo>
              Add the regular times and places, for example &ldquo;Saturday mornings in
              Dublanc&rdquo;.
            </Todo>
          </section>
          <section aria-labelledby="private-title">
            <h2 id="private-title" className="mb-2 text-xl font-bold">
              What happens to your message
            </h2>
            <p className="text-pretty">
              Only the site&rsquo;s admin reads it. It is never shown on the website, and we never
              share or sell your details. See the{" "}
              <Link href="/policies/privacy">privacy policy</Link>.
            </p>
          </section>
        </aside>
      </div>

      <PageFoot path="/contact" shareText={`Contact ${SITE.name}`} contentUpdated={COPY_UPDATED} />
    </>
  );
}
