import type { Metadata } from "next";
import { Kweyol, PageFoot, PageHeader } from "@/components/site";
import { Link } from "@/components/ui";
import NextLink from "@/components/ui/NextLink";
import { ChevronRightIcon } from "@/components/ui/icons";
import { KWEYOL } from "@/lib/kweyol";
import { pageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";
import { VILLAGE_PROMISES } from "@/lib/village-promises";
import { VILLAGE_PAGE_NAMES, VILLAGES, VILLAGES_HREF, villagePath } from "@/lib/villages";

const TITLE = "Villages";
const DESCRIPTION =
  "A page for each village of the constituency: Colihaut, Dublanc (including Syndicate) and Bioche.";

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: VILLAGES_HREF,
});

/** When the words on this page last changed. Update it when you edit the copy. */
const COPY_UPDATED = "2026-12-25";

/** The three village pages (plan, section 9), so everyone finds their own. */
export default function VillagesPage() {
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: TITLE }]}
        kicker={<Kweyol phrase={KWEYOL.everyVillage} />}
        title={TITLE}
        lead="Find your own village: its projects, promises, events and news, and what people there have asked for."
      />
      <ul className="grid gap-4 md:grid-cols-3">
        {VILLAGES.map((v) => {
          const tagline = VILLAGE_PROMISES.find((p) => p.village === v)?.tagline;
          return (
            <li key={v}>
              <NextLink
                href={villagePath(v)}
                className="group flex h-full flex-col gap-2 rounded-md border-2 border-rule-soft bg-ground p-4 hover:border-action"
              >
                <span className="display flex items-center justify-between gap-2 text-2xl text-night">
                  {VILLAGE_PAGE_NAMES[v]}
                  <ChevronRightIcon className="shrink-0 text-action" />
                </span>
                {tagline ? <span className="text-pretty text-ink">{tagline}</span> : null}
              </NextLink>
            </li>
          );
        })}
      </ul>
      <p className="mt-10 max-w-[65ch] text-pretty">
        Every project across the three villages is in the{" "}
        <Link href="/projects">project tracker</Link>.
      </p>
      <PageFoot
        path={VILLAGES_HREF}
        shareText={`${TITLE}: ${SITE.name}`}
        contentUpdated={COPY_UPDATED}
      />
    </>
  );
}
