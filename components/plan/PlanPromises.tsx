import { connection } from "next/server";
import { Suspense } from "react";
import { SectionLoading, SectionUnavailable } from "@/components/home/Section";
import { PromiseList } from "@/components/promises/PromiseList";
import { Link } from "@/components/ui";
import type { PlanSlug } from "@/lib/manifesto";
import { promisesHref, sortPromises } from "@/lib/promises";
import { getPublicPromises } from "@/lib/promises.server";

/** The promise tracker's promises under this plan, each with its status. None: nothing shown. */
export function PlanPromises({ slug }: { slug: PlanSlug }) {
  return (
    <Suspense fallback={<SectionLoading what="promises" className="mt-12 min-h-32" />}>
      <PromiseSection slug={slug} />
    </Suspense>
  );
}

async function PromiseSection({ slug }: { slug: PlanSlug }) {
  await connection();
  let promises;
  try {
    promises = (await getPublicPromises()).filter((p) => p.planSlug === slug);
  } catch (error) {
    console.error(`Plan ${slug}: could not load its promises`, error);
    return (
      <div className="mt-12">
        <SectionUnavailable what="promises" />
      </div>
    );
  }
  if (promises.length === 0) return null;
  return (
    <section aria-labelledby="promises-title" className="mt-12">
      <h2 id="promises-title" className="mb-1 text-2xl font-bold">
        Promises under this plan
      </h2>
      <p className="mb-4 text-ink-muted">
        Where each one stands today, from the{" "}
        <Link href={promisesHref({ plan: slug })}>promise tracker</Link>.
      </p>
      <PromiseList promises={sortPromises(promises)} showPlace showPlan={false} headingLevel={3} />
    </section>
  );
}
