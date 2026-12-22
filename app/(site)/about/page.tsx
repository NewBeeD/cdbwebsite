import type { Metadata } from "next";
import { SampleNotice } from "@/components/content/SampleNotice";
import { PageFoot, PageHeader } from "@/components/site";
import { Link } from "@/components/ui";
import About, { frontmatter } from "@/content/about.mdx";
import { parsePageFrontmatter } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";

const page = parsePageFrontmatter("about.mdx", frontmatter);

export const metadata: Metadata = pageMetadata({
  title: page.title,
  description: page.description,
  path: "/about",
});

/**
 * About Danphil (plan, section 2). The words live in content/about.mdx; every factual
 * claim is marked "To confirm" until Danphil has checked it.
 */
export default function AboutPage() {
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "About" }]}
        kicker={SITE.title}
        title={page.title}
        lead={SITE.secondaryLine}
      />
      {page.sample ? <SampleNotice /> : null}
      <div className="[&>h2:first-child]:mt-0">
        <About />
      </div>
      <p className="mt-10 max-w-[65ch] text-pretty">
        Read <Link href="/plan">the plan</Link>, follow the <Link href="/projects">projects</Link>,
        or{" "}
        <Link href="/contact" prefetch={false}>
          get in touch
        </Link>
        .
      </p>
      <PageFoot path="/about" shareText={`About ${SITE.name}`} contentUpdated={page.lastUpdated} />
    </>
  );
}
