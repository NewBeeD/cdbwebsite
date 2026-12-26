import { IssueStatusBadge, Link, SampleTag } from "@/components/ui";
import { ChevronRightIcon } from "@/components/ui/icons";
import { cx } from "@/lib/cx";
import { formatDate } from "@/lib/dates";
import {
  issueAnchor,
  issuePhotoSources,
  ISSUE_KIND_SHORT,
  ISSUE_STATUSES,
  ISSUE_STATUS_MEANINGS,
} from "@/lib/issues";
import type { PublicIssue } from "@/lib/issues.server";
import { VILLAGE_LABELS } from "@/lib/places";

/**
 * Published reports, one card each: number, kind, village and place, status (icon and
 * words) with its note, the description, and the photo once staff have checked it. Never
 * who reported it.
 */
export function IssueList({
  issues,
  headingLevel = 2,
  showVillage = true,
}: {
  issues: readonly PublicIssue[];
  headingLevel?: 2 | 3;
  showVillage?: boolean;
}) {
  const H = headingLevel === 2 ? "h2" : "h3";
  return (
    <ol className="flex flex-col gap-4">
      {issues.map((i) => {
        const photo = i.hasPhoto ? issuePhotoSources(i.id) : null;
        return (
          <li key={i.id} id={issueAnchor(i.number)} className="scroll-mt-4">
            <article className="flex flex-col gap-3 rounded-md border-2 border-rule-soft p-4 sm:flex-row sm:gap-5">
              {photo ? (
                <a href={photo.full} className="shrink-0 self-start">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo.src}
                    srcSet={photo.srcSet}
                    sizes="(min-width: 640px) 12rem, 100vw"
                    alt={`Photo sent with issue ${i.number}`}
                    loading="lazy"
                    decoding="async"
                    width={480}
                    height={360}
                    className="aspect-[4/3] w-full rounded-sm bg-ground-2 object-cover sm:w-48"
                  />
                  <span className="sr-only"> (open the full photo)</span>
                </a>
              ) : null}
              <div className="flex min-w-0 flex-col gap-2">
                <H className="text-xl font-bold text-pretty">
                  <span className="text-ink-muted tabular-nums">#{i.number}</span>{" "}
                  {ISSUE_KIND_SHORT[i.kind]}
                  {showVillage ? `, ${VILLAGE_LABELS[i.village]}` : ""}
                  {i.isSample ? <SampleTag className="ms-2 align-middle" /> : null}
                </H>
                <p className="text-ink-muted">{i.place}</p>
                <div>
                  <IssueStatusBadge status={i.status} />
                  {i.statusNote ? <p className="mt-1 ps-9 text-pretty">{i.statusNote}</p> : null}
                </div>
                <p className="max-w-[65ch] text-pretty whitespace-pre-line">{i.description}</p>
                {i.project ? (
                  <p>
                    Part of the project{" "}
                    <Link href={`/projects/${i.project.slug}`} prefetch={false}>
                      {i.project.name}
                    </Link>
                  </p>
                ) : null}
                <p className="text-sm text-ink-muted">
                  On the list since{" "}
                  <time dateTime={i.publishedAt.toISOString()}>{formatDate(i.publishedAt)}</time>
                  {i.status !== "open" ? (
                    <>
                      {" "}
                      · status changed{" "}
                      <time dateTime={i.statusChangedAt.toISOString()}>
                        {formatDate(i.statusChangedAt)}
                      </time>
                    </>
                  ) : null}
                </p>
              </div>
            </article>
          </li>
        );
      })}
    </ol>
  );
}

/** What each status means, on tap. */
export function IssueStatusKey({ className }: { className?: string }) {
  return (
    <details className={cx("group border-y-2 border-rule-soft", className)}>
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 py-1 font-semibold text-action hover:text-action-hover">
        What the labels mean
        <ChevronRightIcon className="shrink-0 transition-transform duration-[var(--dur-base)] ease-out group-open:rotate-90" />
      </summary>
      <dl className="grid gap-3 pb-4 sm:grid-cols-2">
        {ISSUE_STATUSES.map((s) => (
          <div key={s}>
            <dt>
              <IssueStatusBadge status={s} />
            </dt>
            <dd className="mt-1 ps-9 text-sm text-pretty text-ink-muted">
              {ISSUE_STATUS_MEANINGS[s]}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
