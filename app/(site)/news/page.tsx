import type { Metadata } from "next";
import { Suspense } from "react";
import { SectionLoading } from "@/components/home/Section";
import { NewsList } from "@/components/news/NewsList";
import { SignUpForm } from "@/components/news/SignUpForm";
import { Kweyol, PageFoot, PageHeader } from "@/components/site";
import { Link } from "@/components/ui";
import { KWEYOL } from "@/lib/kweyol";
import { pageMetadata } from "@/lib/metadata";
import { NEWS_PATH } from "@/lib/news";
import { SITE, whatsAppChannelUrl } from "@/lib/site";
import { turnstileConfig } from "@/lib/turnstile";

const DESCRIPTION =
  "Short updates on the work in Colihaut, Dublanc, Syndicate and Bioche: what was done this week, with photos and videos. Get them by email or WhatsApp.";

export const metadata: Metadata = pageMetadata({
  title: "News and updates",
  description: DESCRIPTION,
  path: NEWS_PATH,
});

/** When the words on this page last changed. Update it when you edit the copy. */
const COPY_UPDATED = "2026-12-26";

/**
 * News and updates (plan, section 8): every published post, newest first, filtered by
 * village or project in the URL. The sign-up form sits in the static shell, so it works
 * without JavaScript.
 */
export default function NewsPage({ searchParams }: PageProps<"/news">) {
  const turnstile = turnstileConfig();
  const whatsApp = whatsAppChannelUrl();
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "News" }]}
        kicker={<Kweyol phrase={KWEYOL.news} />}
        title="News and updates"
        lead="This week in the constituency: what was done, where, and what comes next. Short posts, every week or two."
      />

      <div className="grid gap-12 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-label="News posts">
          <Suspense fallback={<SectionLoading what="news" className="min-h-72" />}>
            <NewsList searchParams={searchParams} />
          </Suspense>
        </section>

        <aside
          aria-labelledby="signup-title"
          className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start"
        >
          <h2 id="signup-title" className="text-2xl font-bold">
            Get the news
          </h2>
          <p className="max-w-[60ch] text-pretty">
            By email or on WhatsApp, about once every week or two. Stop whenever you like. We never
            sell or share your address or number.
          </p>
          <SignUpForm turnstileSiteKey={turnstile.enabled ? turnstile.siteKey : null} />
          {whatsApp ? (
            <p className="max-w-[60ch] text-ink-muted">
              No sign-up needed: you can also follow{" "}
              <Link href={whatsApp} external>
                the WhatsApp channel
              </Link>
              .
            </p>
          ) : null}
          <p className="max-w-[60ch] text-sm text-ink-muted">
            What we keep and why: the <Link href="/policies/privacy">privacy policy</Link>.
          </p>
        </aside>
      </div>

      <PageFoot
        path={NEWS_PATH}
        shareText={`News and updates: ${SITE.name}`}
        sources={["updates"]}
        contentUpdated={COPY_UPDATED}
      />
    </>
  );
}
