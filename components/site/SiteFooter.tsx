import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { Link } from "@/components/ui";
import { KWEYOL } from "@/lib/kweyol";
import { EMERGENCY_HREF, facebookUrl, FUND_HREF, POLICY_LINKS, SITE } from "@/lib/site";
import { getWhatsAppChannelUrl } from "@/lib/site-settings";
import { VILLAGES_HREF } from "@/lib/villages";
import { Kweyol } from "./Kweyol";

// Footer links are rarely followed: no prefetching, so they cost no data until tapped.
const linkClass = "min-h-11 items-center";

function FooterSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="display mb-1 text-lg text-night">{title}</h2>
      {children}
    </section>
  );
}

/**
 * Who runs the site, how to reach them, the policies, and a clear pointer that the
 * Fund is separate. The Fund box wears the Fund's own paint (data-brand="fund"), so
 * even here the two never blur.
 */
export function SiteFooter() {
  const facebook = facebookUrl();

  return (
    <footer className="mt-auto bg-ground-2">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:grid-cols-2 lg:grid-cols-3">
        <FooterSection title="Contact">
          <ul>
            <li>
              <Link href="/contact" prefetch={false} className={linkClass}>
                Send a message
              </Link>
            </li>
            <li>
              <Link href="/get-involved/report" prefetch={false} className={linkClass}>
                Report a problem
              </Link>
            </li>
            {/* The link is set in the admin (site settings): it streams in after the page. */}
            <Suspense fallback={null}>
              <WhatsAppChannelItem />
            </Suspense>
            {facebook ? (
              <li>
                <Link href={facebook} external className={linkClass}>
                  Facebook page
                </Link>
              </li>
            ) : null}
            <li>
              {/* Plain HTML outside the app, so a plain link (a full page load). */}
              <a href={EMERGENCY_HREF} className="link inline-flex min-h-11 items-center">
                Emergency information (very light page)
              </a>
            </li>
          </ul>
        </FooterSection>

        <FooterSection title="Policies">
          <ul>
            {POLICY_LINKS.map((p) => (
              <li key={p.href}>
                <Link href={p.href} prefetch={false} className={linkClass}>
                  {p.label}
                </Link>
              </li>
            ))}
          </ul>
        </FooterSection>

        <FooterSection title="Who runs this site">
          <p className="max-w-[65ch]">
            This site is run by {SITE.name}, {SITE.title}. {SITE.secondaryLine}
          </p>
          <div
            data-brand="fund"
            className="mt-4 rounded-md border border-rule-soft bg-ground p-4 text-ink"
          >
            <p>
              <span className="font-bold">The {SITE.fundName} is separate.</span> It is independent
              of any party or government, with its own books.
            </p>
            <Link href={FUND_HREF} prefetch={false} className={linkClass}>
              Visit the Fund
            </Link>
          </div>
        </FooterSection>
      </div>
      <div className="border-t border-rule-soft">
        <p className="mx-auto max-w-6xl px-4 py-4 text-sm text-ink-muted">
          <Kweyol
            phrase={KWEYOL.thanks}
            className="font-semibold"
            englishClassName="font-semibold"
          />{" "}
          for checking the work.
          {/* One plain link (no client Link) to keep every page's weight down. */}
          <a href={VILLAGES_HREF} className="link block min-h-11 py-2.5">
            Colihaut · Dublanc (including Syndicate) · Bioche
          </a>
        </p>
      </div>
    </footer>
  );
}

async function WhatsAppChannelItem() {
  await connection();
  const channel = await getWhatsAppChannelUrl();
  if (!channel) return null;
  return (
    <li>
      <Link href={channel} external className={linkClass}>
        WhatsApp updates channel
      </Link>
    </li>
  );
}
