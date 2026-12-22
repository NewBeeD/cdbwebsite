import NextLink from "next/link";
import { ActionTally, Card, ProgressBar, SampleTag, StatusBadge } from "@/components/ui";
import { PinIcon } from "@/components/ui/icons";
import { placeLabel, toDesignStatus, type DbProjectStatus, type Village } from "@/lib/places";

export type ProjectCardData = {
  slug: string;
  name: string;
  villages: readonly Village[];
  place: string | null;
  status: DbProjectStatus;
  holdReason: string | null;
  summary: string;
  isSample: boolean;
  milestones: readonly {
    title: string;
    done: boolean;
    weight: number | null;
    doneOn: string | null;
  }[];
  actions: readonly { title: string; date: string }[];
};

/**
 * One project in a list: status, name (the link), where it is, one line on what it is,
 * then its milestone bar, or the action count for Advocating projects (only government
 * can deliver those, so a bar would be a fake). On-hold projects always show their reason.
 */
export function ProjectCard({
  project,
  headingLevel = 3,
}: {
  project: ProjectCardData;
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const status = toDesignStatus(project.status);
  return (
    <Card as="li" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <StatusBadge
          status={status}
          reason={status === "on-hold" ? (project.holdReason ?? "reason to be added") : undefined}
        />
        {project.isSample ? <SampleTag /> : null}
      </div>
      <div>
        <Heading className="text-lg leading-snug font-bold text-balance">
          <NextLink
            href={`/projects/${project.slug}`}
            className="text-action underline decoration-[1.5px] underline-offset-[0.2em] hover:text-action-hover hover:decoration-[3px]"
          >
            {project.name}
          </NextLink>
        </Heading>
        <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-ink-muted">
          <PinIcon size={16} className="shrink-0" />
          {placeLabel(project.villages, project.place)}
        </p>
        <p className="mt-2 line-clamp-3 text-pretty">{project.summary}</p>
      </div>
      <div className="mt-auto">
        {project.status === "advocating" ? (
          <ActionTally size="sm" actions={project.actions} />
        ) : (
          <ProgressBar
            size="sm"
            milestones={project.milestones}
            label={`Progress on ${project.name}`}
          />
        )}
      </div>
    </Card>
  );
}
