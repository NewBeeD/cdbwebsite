import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { SectionLoading, SectionUnavailable } from "@/components/home/Section";
import { PageFoot, PageHeader } from "@/components/site";
import { EmptyState, Link, SampleTag } from "@/components/ui";
import { formatDate } from "@/lib/dates";
import { pageMetadata } from "@/lib/metadata";
import { PAST_PROMISES_PATH, promisePlace, PROMISES_PATH } from "@/lib/promises";
import { getPastPromises } from "@/lib/promises.server";
import { SITE } from "@/lib/site";

const TITLE = "Past government promises: the record";
const DESCRIPTION =
  "Promises made to Colihaut, Dublanc, Syndicate and Bioche in the past, each with its source and date. No opinions, just the record.";

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PAST_PROMISES_PATH,
});

/** When the words on this page last changed. Update it when you edit the copy. */
const COPY_UPDATED = "2026-12-25";

/**
 * The optional record of past government promises (plan, section 6). An entry is only
 * accepted with a source (a news link, a budget document, a public statement) and its date:
 * the database refuses one without (migration *_promises). Facts only, no opinions.
 */
export default function PastPromisesPage() {
  return (
    <>
      <PageHeader
        crumbs={[
          { label: "Home", href: "/" },
          { label: "The Plan", href: "/plan" },
          { label: "Promises", href: PROMISES_PATH },
          { label: "The record" },
        ]}
        title={TITLE}
        lead="Promises made to our communities in the past, each with where and when it was said. No opinions, just the record."
      />
      <Suspense fallback={<SectionLoading what="record" className="min-h-48" />}>
        <Record />
      </Suspense>
      <p className="mt-10 max-w-[65ch] text-pretty text-ink-muted">
        Every entry has a source you can open and a date. If something here is wrong or out of date,{" "}
        <Link href="/contact">tell us</Link> and we will check it. My own promises, and what has
        happened to each, are in the <Link href={PROMISES_PATH}>promise tracker</Link>.
      </p>
      <PageFoot
        path={PAST_PROMISES_PATH}
        shareText={`${TITLE}: ${SITE.name}`}
        sources={["pastPromises"]}
        contentUpdated={COPY_UPDATED}
      />
    </>
  );
}

async function Record() {
  await connection();
  let entries;
  try {
    entries = await getPastPromises();
  } catch (error) {
    console.error("Past promises: could not load the record", error);
    return <SectionUnavailable what="record" />;
  }
  if (entries.length === 0) {
    return (
      <EmptyState title="Nothing in the record yet">
        An entry is added only with its source and date: a news report, a budget document or a
        public statement.
      </EmptyState>
    );
  }
  return (
    <ol className="divide-y-2 divide-rule-soft border-y-2 border-rule-soft">
      {entries.map((e) => (
        <li key={e.id} className="flex flex-col gap-2 py-4">
          <h2 className="flex flex-wrap items-center gap-x-2 gap-y-1 text-lg leading-snug font-bold text-balance">
            {e.title}
            {e.isSample ? <SampleTag /> : null}
          </h2>
          <p>
            <time dateTime={e.saidOn} className="font-semibold">
              {formatDate(e.saidOn)}
            </time>
            {" · "}
            {e.saidBy}
            {" · "}
            <span className="text-ink-muted">
              {promisePlace({ villages: e.villages, syndicate: false })}
            </span>
          </p>
          {e.note ? <p className="max-w-[60ch] text-pretty">{e.note}</p> : null}
          <p className="flex flex-col gap-x-5 sm:flex-row sm:flex-wrap">
            <span className="font-semibold">Source:</span>
            {e.sourceUrl ? (
              <Link href={e.sourceUrl} external className="min-h-11 items-center sm:min-h-0">
                {e.sourceLabel}
              </Link>
            ) : null}
            {e.sourceDocumentId ? (
              <a
                href={`/files/${e.sourceDocumentId}`}
                className="inline-flex min-h-11 items-center text-action underline underline-offset-[0.2em] hover:text-action-hover sm:min-h-0"
              >
                {e.sourceUrl ? "The document" : e.sourceLabel}
              </a>
            ) : null}
          </p>
        </li>
      ))}
    </ol>
  );
}
