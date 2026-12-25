import { RichText } from "@/components/content/RichText";
import { UpdatePhotos } from "@/components/content/UpdatePhotos";
import type { ReactNode } from "react";
import { ButtonLink, EmptyState, Link, MoneyAmount, SampleTag, Tag } from "@/components/ui";
import { CameraIcon, CompletedIcon, ExternalIcon } from "@/components/ui/icons";
import { cx } from "@/lib/cx";
import { formatDate, toDate } from "@/lib/dates";
import { formatEcCents } from "@/lib/money";
import { computeProgress, summariseProgress } from "@/lib/progress";
import {
  ADVOCACY_TYPE_LABELS,
  BUCKET_BOOKS,
  hoursLabel,
  PARTNER_KIND_LABELS,
  PHOTO_STAGE_LABELS,
  volunteerTotals,
} from "@/lib/projects";
import { photoSources } from "@/lib/photo-src";
import type { ProjectPage } from "@/lib/projects.server";
import { newsHref, newsPostPath } from "@/lib/news";
import { FUND_HREF, SITE } from "@/lib/site";

// The sections of one project's page (plan, section 4), in the plan's order. Each says
// plainly when it has nothing yet, rather than disappearing, so an empty part reads as
// "not yet" and never as hidden.

function When({ day, className }: { day: string; className?: string }) {
  return (
    <time dateTime={day} className={className}>
      {formatDate(day)}
    </time>
  );
}

export function DetailSection({
  id,
  title,
  sub,
  children,
  className,
}: {
  id: string;
  title: ReactNode;
  sub?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section aria-labelledby={`${id}-title`} id={id} className={cx("mt-12 scroll-mt-4", className)}>
      <h2 id={`${id}-title`} className="text-2xl font-bold text-balance">
        {title}
      </h2>
      {sub ? <p className="mt-0.5 text-ink-muted">{sub}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Donate to this project / Volunteer for this project, as fits the project. */
export function HelpButtons({ project, className }: { project: ProjectPage; className?: string }) {
  if (project.status === "completed") return null;
  const q = encodeURIComponent(project.slug);
  const canGive = project.bucket !== "fund" && project.status !== "advocating";
  return (
    <div className={cx("flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center", className)}>
      {canGive ? (
        <ButtonLink href={`/donate?project=${q}`} prefetch={false}>
          Donate to this project
        </ButtonLink>
      ) : null}
      <ButtonLink
        href={`/contact?about=volunteer&project=${q}`}
        variant={canGive ? "secondary" : "primary"}
        prefetch={false}
      >
        {project.status === "advocating" ? "Help push for this" : "Volunteer for this project"}
      </ButtonLink>
      {project.bucket === "fund" ? (
        <p className="max-w-[45ch] text-sm text-ink-muted">
          Gifts to the {SITE.fundName} open once its own bank account is set up.{" "}
          <Link href={FUND_HREF} prefetch={false}>
            About the Fund
          </Link>
        </p>
      ) : null}
    </div>
  );
}

export function WhatAndWhy({ project }: { project: ProjectPage }) {
  return (
    <DetailSection id="what" title="What and why">
      <div className="max-w-[65ch] space-y-4 text-pretty">
        <p>{project.summary}</p>
        {project.problem ? (
          <div>
            <h3 className="font-bold">The problem it solves</h3>
            <p className="mt-1 whitespace-pre-line">{project.problem}</p>
          </div>
        ) : null}
        {project.beneficiaries ? (
          <div>
            <h3 className="font-bold">Who benefits</h3>
            <p className="mt-1">{project.beneficiaries}</p>
          </div>
        ) : null}
      </div>
    </DetailSection>
  );
}

/** The checklist that drives the bar, every step visible (not only behind "Why?"). */
export function MilestoneChecklist({ project }: { project: ProjectPage }) {
  const p = computeProgress(project.milestones);
  return (
    <DetailSection
      id="milestones"
      title="Milestones"
      sub={
        // With none yet, the empty state below says so; a second sentence would repeat it.
        p.total === 0
          ? undefined
          : `${summariseProgress(p)}. The bar above is worked out from this list.`
      }
    >
      {p.total === 0 ? (
        <EmptyState title="No milestones yet">
          The steps for this project will be listed here, and the progress bar fills as each one is
          done.
        </EmptyState>
      ) : (
        <ol className="max-w-[65ch] divide-y divide-rule-soft border-y-2 border-rule-soft">
          {project.milestones.map((m, i) => (
            <li key={i} className="flex items-start gap-3 py-3">
              <span
                className={cx(
                  "mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-sm border-2 border-data",
                  m.done ? "bg-data text-on-night" : "bg-ground",
                )}
                aria-hidden="true"
              >
                {m.done ? <CompletedIcon size={16} /> : null}
              </span>
              <span className="flex-1">
                <span className="sr-only">{m.done ? "Done: " : "Not done yet: "}</span>
                <span className={m.done ? "font-semibold" : undefined}>{m.title}</span>
                <span className="block text-sm text-ink-muted">
                  {m.done ? (
                    m.doneOn ? (
                      <>
                        Done <When day={m.doneOn} />
                      </>
                    ) : (
                      "Done"
                    )
                  ) : (
                    "Not done yet"
                  )}
                  {p.weighted ? ` · ${Math.round(p.shares[i])}% of the work` : null}
                </span>
              </span>
            </li>
          ))}
        </ol>
      )}
      {p.weighted ? (
        <p className="mt-3 max-w-[65ch] text-sm text-ink-muted">
          Bigger steps count for more of the bar. Each step&rsquo;s share is shown beside it.
        </p>
      ) : null}
    </DetailSection>
  );
}

/** Letters, meetings, petitions and follow-ups, newest first, with any reply. */
export function AdvocacyLog({ project }: { project: ProjectPage }) {
  if (project.status !== "advocating" && project.advocacy.length === 0) return null;
  return (
    <DetailSection
      id="actions"
      title="Actions taken"
      sub="Only government can deliver this, so we show every step taken to push for it."
    >
      {project.advocacy.length === 0 ? (
        <EmptyState title="No actions recorded yet">
          Each letter, meeting, petition and follow-up will be listed here with its date and any
          reply.
        </EmptyState>
      ) : (
        <ol className="max-w-[70ch] divide-y-2 divide-rule-soft border-y-2 border-rule-soft">
          {project.advocacy.map((a) => (
            <li key={a.id} className="py-4">
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <When day={a.takenOn} className="font-semibold tabular-nums" />
                <Tag>{ADVOCACY_TYPE_LABELS[a.type]}</Tag>
                <span className="text-ink-muted">To: {a.sentTo}</span>
              </p>
              <p className="mt-1 text-pretty">{a.summary}</p>
              <p className="mt-1 text-sm">
                <span className="font-semibold">Response: </span>
                {a.response ? (
                  <>
                    {a.response}
                    {a.responseOn ? (
                      <span className="text-ink-muted">
                        {" "}
                        (<When day={a.responseOn} />)
                      </span>
                    ) : null}
                  </>
                ) : (
                  <span className="text-ink-muted">None yet</span>
                )}
              </p>
              {a.attachment ? (
                <p className="mt-1">
                  <a
                    href={`/files/${a.attachment.id}`}
                    className="inline-flex min-h-11 items-center gap-1.5 font-medium text-action underline underline-offset-[0.2em] hover:text-action-hover"
                  >
                    See a copy: {a.attachment.title}
                    <ExternalIcon size={16} />
                  </a>
                </p>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </DetailSection>
  );
}

/** Budget, raised, spent and balance from approved entries, and where the money is kept. */
export function MoneyBox({ project }: { project: ProjectPage }) {
  const m = project.money;
  const href = `/every-dollar?project=${encodeURIComponent(project.slug)}`;
  return (
    <DetailSection
      id="money"
      title="Money"
      sub={`Approved entries only. Kept in ${BUCKET_BOOKS[project.bucket]}.`}
    >
      <div className="rounded-md border border-rule bg-ground">
        <dl className="grid grid-cols-2 divide-rule-soft sm:grid-cols-4 sm:divide-x-2">
          <Figure label="Budget">
            {m.budgetCents === null ? (
              <span className="text-ink-muted">Not set yet</span>
            ) : (
              <MoneyAmount cents={m.budgetCents} />
            )}
          </Figure>
          <Figure label="Raised">
            <MoneyAmount cents={m.raisedCents} />
          </Figure>
          <Figure
            label="Spent"
            note={m.feesCents > 0 ? `Includes ${formatEcCents(m.feesCents)} in fees` : undefined}
          >
            <MoneyAmount cents={m.spentCents} />
          </Figure>
          <Figure label="Balance" note="Raised minus spent">
            <MoneyAmount cents={m.balanceCents} />
          </Figure>
        </dl>
        <div className="space-y-2 border-t-2 border-rule-soft px-4 py-3 text-sm">
          {m.inKindCents > 0 ? (
            <p>
              Plus {formatEcCents(m.inKindCents)} in gifts of goods and time (estimated value, not
              in the balance).
            </p>
          ) : null}
          {m.budgetCents !== null && m.raisedCents < m.budgetCents ? (
            <p>Still needed: {formatEcCents(m.budgetCents - m.raisedCents)}.</p>
          ) : null}
          <p>
            {m.entries === 0 ? (
              "No money in or out for this project yet."
            ) : (
              <Link href={href} prefetch={false} className="min-h-11 items-center">
                {m.entries === 1
                  ? "See this project’s 1 entry on Every Dollar"
                  : `See all ${m.entries} entries for this project on Every Dollar`}
              </Link>
            )}
          </p>
        </div>
      </div>
    </DetailSection>
  );
}

function Figure({ label, note, children }: { label: string; note?: string; children: ReactNode }) {
  return (
    <div className="border-rule-soft px-4 py-3 even:border-s-2 nth-[-n+2]:border-b-2 sm:even:border-s-0 sm:nth-[-n+2]:border-b-0">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="mt-0.5 text-lg">
        {children}
        {note ? <span className="block text-xs text-ink-muted">{note}</span> : null}
      </dd>
    </div>
  );
}

export function Timeline({ project, now }: { project: ProjectPage; now: Date }) {
  const rows: [string, string | null, string][] = [
    ["Started", project.startOn, "Not started yet"],
    ["Expected to finish", project.expectedFinishOn, "No date set yet"],
    [
      "Finished",
      project.finishedOn,
      project.status === "completed" ? "Date to be added" : "Not finished yet",
    ],
  ];
  const late =
    !project.finishedOn &&
    project.expectedFinishOn &&
    toDate(project.expectedFinishOn).getTime() < now.getTime();
  return (
    <DetailSection id="timeline" title="Timeline">
      <dl className="grid max-w-[65ch] gap-3 sm:grid-cols-3">
        {rows.map(([label, day, none]) => (
          <div key={label} className="border-t-2 border-rule pt-2">
            <dt className="text-sm text-ink-muted">{label}</dt>
            <dd className="font-semibold">
              {day ? (
                <When day={day} />
              ) : (
                <span className="font-normal text-ink-muted">{none}</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
      {late ? (
        <p className="mt-3 max-w-[65ch] text-pretty">
          This is past its expected finish date. See{" "}
          <a
            href="#problems"
            className="font-medium text-action underline underline-offset-[0.2em]"
          >
            problems and delays
          </a>{" "}
          for why.
        </p>
      ) : null}
    </DetailSection>
  );
}

export function Partners({ project }: { project: ProjectPage }) {
  return (
    <DetailSection id="partners" title="Partners and donors">
      {project.partners.length === 0 ? (
        <p className="max-w-[65ch] text-ink-muted">
          No partners listed yet. Businesses, diaspora groups, NGOs, village councils and
          cooperatives who help will be named here. People who give are shown on{" "}
          <Link href="/every-dollar" prefetch={false}>
            Every Dollar
          </Link>
          , by name only if they agree.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {project.partners.map((p, i) => (
            <li key={i} className="rounded-md border-2 border-rule-soft px-4 py-3">
              <p className="flex flex-wrap items-center gap-2">
                <span className="font-bold">{p.name}</span>
                <Tag>{PARTNER_KIND_LABELS[p.kind as keyof typeof PARTNER_KIND_LABELS]}</Tag>
                {p.isSample ? <SampleTag /> : null}
              </p>
              {p.contribution ? <p className="mt-1 text-sm">{p.contribution}</p> : null}
            </li>
          ))}
        </ul>
      )}
    </DetailSection>
  );
}

/** Before / during / after, each photo dated. Only approved photos whose people agreed. */
export function Photos({ project }: { project: ProjectPage }) {
  const stages = (["before", "during", "after"] as const).map((stage) => ({
    stage,
    photos: project.photos.filter((p) => p.stage === stage),
  }));
  const other = project.photos.filter((p) => p.stage === null);
  return (
    <DetailSection id="photos" title="Photos" sub="Before, during and after, with dates.">
      {project.photos.length === 0 ? (
        <EmptyState title="No photos yet" icon={<CameraIcon size={28} />}>
          Photos go up once they are checked, and only with the agreement of anyone in them.
        </EmptyState>
      ) : (
        <div className="space-y-6">
          {[...stages, { stage: null, photos: other }]
            .filter((g) => g.photos.length > 0)
            .map((g) => (
              <div key={g.stage ?? "other"}>
                <h3 className="mb-2 font-bold">
                  {g.stage ? PHOTO_STAGE_LABELS[g.stage] : "More photos"}
                </h3>
                <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {g.photos.map((p) => (
                    <li key={p.id}>
                      <figure>
                        <a href={`/files/${p.id}`} className="block">
                          {/* Served through /files (a checked, short-lived link), so not next/image; WebP copies sized for the grid. */}
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            {...photoSources(p.id)}
                            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                            alt={p.caption ?? p.title}
                            loading="lazy"
                            decoding="async"
                            className="aspect-[4/3] w-full rounded-md border-2 border-rule-soft bg-ground-2 object-cover"
                          />
                        </a>
                        <figcaption className="mt-1 text-sm">
                          {p.caption ?? p.title}
                          {p.takenOn ? (
                            <span className="block text-ink-muted">
                              Taken <When day={p.takenOn} />
                            </span>
                          ) : null}
                        </figcaption>
                      </figure>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
        </div>
      )}
    </DetailSection>
  );
}

export function UpdatesLog({ project }: { project: ProjectPage }) {
  return (
    <DetailSection id="updates" title="Updates">
      {project.updates.length === 0 ? (
        <p className="text-ink-muted">No updates posted yet.</p>
      ) : (
        <ol className="max-w-[65ch] divide-y-2 divide-rule-soft border-y-2 border-rule-soft">
          {project.updates.map((u) => (
            <li key={u.slug} className="py-5">
              <p className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
                <time dateTime={u.publishedAt.toISOString()} className="font-semibold text-ink">
                  {formatDate(u.publishedAt)}
                </time>
                {u.isSample ? <SampleTag /> : null}
              </p>
              <h3 className="mt-0.5 text-lg font-bold text-balance">
                <Link href={newsPostPath(u.slug)} className="text-ink">
                  {u.title}
                </Link>
              </h3>
              <RichText text={u.body} className="mt-1" />
              <div className="mt-2">
                <UpdatePhotos photos={u.photos} />
              </div>
              {u.hasVideo ? (
                <p className="mt-2">
                  <Link href={newsPostPath(u.slug)} className="min-h-11 items-center">
                    Watch the video with this update
                  </Link>
                </p>
              ) : null}
            </li>
          ))}
        </ol>
      )}
      {project.updates.length > 0 ? (
        <p className="mt-4">
          <Link href={newsHref({ project: project.slug })} className="min-h-11 items-center">
            These updates on the news page
          </Link>
        </p>
      ) : null}
    </DetailSection>
  );
}

/** Counts and hours, never a list of who came. Thank-yous by name only with consent. */
export function Volunteers({ project }: { project: ProjectPage }) {
  const t = volunteerTotals(project.volunteerDays);
  return (
    <DetailSection id="volunteers" title="Volunteers">
      {t.sessions === 0 ? (
        <p className="max-w-[65ch] text-ink-muted">
          No volunteer days recorded yet. Every day of service will be counted here.
        </p>
      ) : (
        <>
          <p className="text-lg text-pretty">
            <strong className="tabular-nums">{hoursLabel(t.hours)}</strong> given over{" "}
            <strong className="tabular-nums">{t.sessions}</strong>{" "}
            {t.sessions === 1 ? "day" : "days"} of work, with{" "}
            <strong className="tabular-nums">{t.turnouts}</strong>{" "}
            {t.turnouts === 1 ? "turn-out" : "turn-outs"}.
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            A turn-out is one person on one day, so someone who came twice counts twice.
          </p>
          <ol className="mt-4 max-w-[65ch] divide-y divide-rule-soft border-y-2 border-rule-soft">
            {project.volunteerDays.map((v) => (
              <li key={v.id} className="flex flex-wrap gap-x-4 gap-y-0.5 py-2.5">
                <When day={v.workedOn} className="w-28 shrink-0 font-semibold tabular-nums" />
                <span className="flex-1">
                  {v.activity}
                  <span className="block text-sm text-ink-muted">
                    {v.peopleCount} {v.peopleCount === 1 ? "person" : "people"},{" "}
                    {hoursLabel(v.hours)}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </>
      )}
      {project.thanks.length > 0 ? (
        <div className="mt-6">
          <h3 className="font-bold">Thank you</h3>
          <ul className="mt-2 flex flex-wrap gap-2">
            {project.thanks.map((th, i) => (
              <li key={i} className="rounded-md border-2 border-rule-soft px-3 py-1.5">
                <span className="font-semibold">{th.name}</span>
                {th.note ? <span className="text-sm text-ink-muted">: {th.note}</span> : null}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-ink-muted">Named with their agreement.</p>
        </div>
      ) : null}
    </DetailSection>
  );
}

/** Problems and delays, stated honestly: open ones first, solved ones kept with the fix. */
export function Problems({ project }: { project: ProjectPage }) {
  const open = project.problems.filter((p) => !p.resolvedOn);
  const solved = project.problems.filter((p) => p.resolvedOn);
  return (
    <DetailSection id="problems" title="Problems and delays">
      {project.problems.length === 0 ? (
        <p className="max-w-[65ch] text-ink-muted">
          None recorded so far. If something goes wrong or runs late, it will be written here.
        </p>
      ) : (
        <ol className="max-w-[70ch] space-y-4">
          {[...open, ...solved].map((p) => (
            <li
              key={p.id}
              className={cx(
                "rounded-md border-2 px-4 py-3",
                p.resolvedOn ? "border-rule-soft" : "border-[var(--f-warning-rule)]",
              )}
            >
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <Tag>{p.resolvedOn ? "Solved" : "Still open"}</Tag>
                <span className="text-ink-muted">
                  Noted <When day={p.notedOn} />
                </span>
              </p>
              <p className="mt-1 font-semibold text-pretty">{p.summary}</p>
              {p.impact ? <p className="mt-1 text-pretty">{p.impact}</p> : null}
              {p.resolvedOn && p.resolution ? (
                <p className="mt-1 text-sm text-pretty">
                  <span className="font-semibold">
                    Solved <When day={p.resolvedOn} />:{" "}
                  </span>
                  {p.resolution}
                </p>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </DetailSection>
  );
}
