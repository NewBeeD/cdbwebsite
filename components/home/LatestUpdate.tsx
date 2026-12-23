import { connection } from "next/server";
import { Suspense } from "react";
import { RichText } from "@/components/content/RichText";
import { UpdatePhotos } from "@/components/content/UpdatePhotos";
import { EmptyState, Link, SampleTag } from "@/components/ui";
import { formatDate } from "@/lib/dates";
import { getLatestUpdate } from "@/lib/home.server";
import { HomeSection, SectionLoading, SectionUnavailable } from "./Section";

/** The newest published post, in full: updates are short ("This week in the constituency"). */
export function LatestUpdate() {
  return (
    <HomeSection id="latest-update" title="Latest update">
      <Suspense fallback={<SectionLoading what="latest update" className="min-h-48" />}>
        <UpdateBox />
      </Suspense>
    </HomeSection>
  );
}

async function UpdateBox() {
  await connection();
  let update;
  try {
    update = await getLatestUpdate();
  } catch (error) {
    console.error("Home: could not load the latest update", error);
    return <SectionUnavailable what="latest update" />;
  }

  if (!update) {
    return (
      <EmptyState title="No updates posted yet">
        Short news on the work, every week or two, will show here.
      </EmptyState>
    );
  }

  return (
    <article className="flex flex-1 flex-col gap-2 rounded-md border-2 border-rule-soft bg-ground p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-lg leading-snug font-bold text-balance">{update.title}</h3>
        {update.isSample ? <SampleTag /> : null}
      </div>
      <p className="text-sm text-ink-muted">
        Posted{" "}
        <time dateTime={update.publishedAt.toISOString()}>{formatDate(update.publishedAt)}</time>
      </p>
      <RichText text={update.body} />
      <UpdatePhotos photos={update.photos} />
      {update.project ? (
        <p className="mt-auto pt-1">
          <Link href={`/projects/${update.project.slug}`} className="min-h-11 items-center">
            About this project: {update.project.name}
          </Link>
        </p>
      ) : null}
    </article>
  );
}
