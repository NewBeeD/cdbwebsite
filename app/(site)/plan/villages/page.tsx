import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DraftNotice } from "@/components/content/DraftNotice";
import { Todo } from "@/components/content/Marks";
import { SectionLoading, SectionUnavailable } from "@/components/home/Section";
import { PromiseList } from "@/components/promises/PromiseList";
import { Kweyol, PageFoot, PageHeader } from "@/components/site";
import { Link } from "@/components/ui";
import { KWEYOL } from "@/lib/kweyol";
import { pageMetadata } from "@/lib/metadata";
import type { Village } from "@/lib/places";
import { groupForVillage, PROMISE_GAPS, PROMISES_PATH, promisesHref } from "@/lib/promises";
import { getPublicPromises } from "@/lib/promises.server";
import { SITE } from "@/lib/site";
import { VILLAGE_PAGE_NAMES, VILLAGE_TAGLINES, VILLAGES, villagePath } from "@/lib/villages";

const TITLE = "Our four communities";
const DESCRIPTION =
  "What we will do in Colihaut, Dublanc, Syndicate and Bioche, so you can find your own.";

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/plan/villages",
});

/** When the words on this page last changed. */
const COPY_UPDATED = "2026-12-25";

/**
 * "Our four communities" from the manifesto, community by community, each promise with its
 * status today (from the promise tracker). Syndicate sits in Dublanc's section, and its
 * promises always say "Syndicate commitment".
 */
export default function VillagePromisesPage() {
  return (
    <>
      <PageHeader
        crumbs={[
          { label: "Home", href: "/" },
          { label: "The Plan", href: "/plan" },
          { label: TITLE },
        ]}
        kicker={<Kweyol phrase={KWEYOL.everyVillage} />}
        title={TITLE}
        lead="Every community has its own story and its own needs. Here is what we will do in each, and where each promise stands."
      >
        <nav aria-label="Jump to a community" className="mt-4">
          <ul className="flex flex-wrap gap-2">
            {VILLAGES.map((v) => (
              <li key={v}>
                <a
                  href={`#${v}`}
                  className="inline-flex min-h-11 items-center rounded-md border-2 border-rule px-3 font-semibold text-action hover:border-action"
                >
                  {VILLAGE_PAGE_NAMES[v]}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </PageHeader>
      <DraftNotice />

      <div className="space-y-12">
        {VILLAGES.map((v) => (
          <section key={v} id={v} aria-labelledby={`${v}-title`} className="scroll-mt-4">
            <h2 id={`${v}-title`} className="text-2xl font-bold">
              {VILLAGE_PAGE_NAMES[v]}
            </h2>
            <p className="mt-1 max-w-[60ch] text-lg text-pretty italic">{VILLAGE_TAGLINES[v]}</p>
            <Suspense fallback={<SectionLoading what="promises" className="mt-5 min-h-40" />}>
              <Promises village={v} />
            </Suspense>
            {PROMISE_GAPS[v] ? <Todo>{PROMISE_GAPS[v]}</Todo> : null}
            <p className="mt-3 flex flex-col gap-x-6 sm:flex-row sm:flex-wrap">
              <Link href={villagePath(v)} className="min-h-11 items-center">
                {VILLAGE_PAGE_NAMES[v]}: projects, events and news
              </Link>
              <Link href={promisesHref({ village: v })} className="min-h-11 items-center">
                In the promise tracker
              </Link>
            </p>
          </section>
        ))}
      </div>

      <p className="mt-10 max-w-[65ch] text-pretty text-ink-muted">
        These promises carry no number targets. Progress is shown in the{" "}
        <Link href="/projects">project tracker</Link>, and every promise&rsquo;s status and history
        in the <Link href={PROMISES_PATH}>promise tracker</Link>. Read each plan in full in{" "}
        <Link href="/plan">The Plan</Link>.
      </p>

      <PageFoot
        path="/plan/villages"
        shareText={`${TITLE}: ${SITE.name}`}
        sources={["promises"]}
        contentUpdated={COPY_UPDATED}
      />
    </>
  );
}

async function Promises({ village }: { village: Village }) {
  await connection();
  let promises;
  try {
    promises = await getPublicPromises();
  } catch (error) {
    console.error(`Our four communities: could not load ${village}'s promises`, error);
    return <SectionUnavailable what="promises" />;
  }
  // The whole constituency's promises are listed once, in the tracker, not under each village.
  const groups = groupForVillage(promises, village).filter((g) => g.key !== "constituency");
  return (
    <>
      {groups.map((g) => (
        <div key={g.key} className="mt-5">
          <h3 className="mb-2 text-lg font-bold">{g.heading}:</h3>
          <PromiseList promises={g.promises} syndicate={g.syndicate} />
        </div>
      ))}
    </>
  );
}
