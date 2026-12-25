import type { Metadata } from "next";
import NextLink from "@/components/ui/NextLink";
import { DraftNotice } from "@/components/content/DraftNotice";
import { Todo } from "@/components/content/Marks";
import { Kweyol, PageFoot, PageHeader } from "@/components/site";
import { Link, Tag } from "@/components/ui";
import { getPlan } from "@/content/manifesto";
import { KWEYOL } from "@/lib/kweyol";
import { pageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";
import { VILLAGE_PROMISES } from "@/lib/village-promises";
import { villagePath } from "@/lib/villages";

const TITLE = "Our four communities";
const DESCRIPTION =
  "What we will do in Colihaut, Dublanc, Syndicate and Bioche, so you can find your own.";

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/plan/villages",
});

/** When the words on this page (and lib/village-promises.ts) last changed. */
const COPY_UPDATED = "2026-12-22";

/**
 * "Our four communities" from the manifesto, community by community. Syndicate sits in
 * Dublanc's section, and its promises always say "Syndicate commitment".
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
        lead="Every community has its own story and its own needs. Here is what we will do in each."
      >
        <nav aria-label="Jump to a community" className="mt-4">
          <ul className="flex flex-wrap gap-2">
            {VILLAGE_PROMISES.map((v) => (
              <li key={v.village}>
                <a
                  href={`#${v.village}`}
                  className="inline-flex min-h-11 items-center rounded-md border-2 border-rule px-3 font-semibold text-action hover:border-action"
                >
                  {v.heading}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </PageHeader>
      <DraftNotice />

      <div className="space-y-12">
        {VILLAGE_PROMISES.map((v) => (
          <section
            key={v.village}
            id={v.village}
            aria-labelledby={`${v.village}-title`}
            className="scroll-mt-4"
          >
            <h2 id={`${v.village}-title`} className="text-2xl font-bold">
              {v.heading}
            </h2>
            <p className="mt-1 max-w-[60ch] text-lg text-pretty italic">{v.tagline}</p>
            {v.groups.map((g) => (
              <div key={g.heading} className="mt-5">
                <h3 className="text-lg font-bold">{g.heading}:</h3>
                <ul className="mt-2 divide-y-2 divide-rule-soft border-y-2 border-rule-soft">
                  {g.promises.map((p) => {
                    const plan = p.plan ? getPlan(p.plan) : null;
                    return (
                      <li
                        key={p.title}
                        className="flex flex-col gap-1 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
                      >
                        <div>
                          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold">
                            {p.title}
                            {g.syndicate ? <Tag>Syndicate commitment</Tag> : null}
                          </p>
                          {p.detail ? (
                            <p className="mt-1 max-w-[60ch] text-pretty">{p.detail}</p>
                          ) : null}
                        </div>
                        {plan ? (
                          <NextLink
                            href={`/plan/${plan.slug}`}
                            className="inline-flex min-h-11 shrink-0 items-center text-sm font-medium text-action underline underline-offset-[0.2em] hover:text-action-hover sm:min-h-0"
                          >
                            <span className="sr-only">{p.title}: </span>
                            Plan {plan.number}: {plan.title}
                          </NextLink>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
            {v.toConfirm ? <Todo>{v.toConfirm}</Todo> : null}
            <p className="mt-3">
              <Link href={villagePath(v.village)} className="min-h-11 items-center">
                {v.heading}: projects, events and news
              </Link>
            </p>
          </section>
        ))}
      </div>

      <p className="mt-10 max-w-[65ch] text-pretty text-ink-muted">
        These promises carry no number targets. Progress is shown in the{" "}
        <Link href="/projects">project tracker</Link>. Read each plan in full in{" "}
        <Link href="/plan">The Plan</Link>.
      </p>

      <PageFoot
        path="/plan/villages"
        shareText={`${TITLE}: ${SITE.name}`}
        contentUpdated={COPY_UPDATED}
      />
    </>
  );
}
