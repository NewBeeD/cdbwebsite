import type { ComponentType, ReactNode, SVGProps } from "react";
import { cx } from "@/lib/cx";
import { STATUS_LABELS, type ProjectStatus } from "@/lib/design/status";
import { ISSUE_STATUS_LABELS, ISSUE_STATUS_PLATES, type IssueStatus } from "@/lib/issues";
import { PROMISE_STATUS_LABELS, PROMISE_STATUS_PLATES, type PromiseStatus } from "@/lib/promises";
import {
  AdvocatingIcon,
  CompletedIcon,
  IdeaIcon,
  InProgressIcon,
  OnHoldIcon,
  PlanningIcon,
  SeekingFundsIcon,
} from "./icons";

const ICONS: Record<ProjectStatus, ComponentType<SVGProps<SVGSVGElement> & { size?: number }>> = {
  idea: IdeaIcon,
  planning: PlanningIcon,
  "seeking-funds": SeekingFundsIcon,
  "in-progress": InProgressIcon,
  completed: CompletedIcon,
  "on-hold": OnHoldIcon,
  advocating: AdvocatingIcon,
};

/*
 * The plate: a small square holding the icon, like a number
 * plate on a door. Its shape carries the stage, so status reads in
 * greyscale: dashed outline (idea), solid outline (planning, advocating),
 * filled (seeking funds, in progress, on hold), filled with a heavier
 * frame (completed). Literal class strings so Tailwind can see them.
 */
const PLATE: Record<ProjectStatus, string> = {
  idea: "rounded-sm border-2 border-dashed border-[var(--s-idea)] text-[var(--s-idea)]",
  planning: "rounded-sm border-2 border-[var(--s-planning)] text-[var(--s-planning)]",
  "seeking-funds":
    "rounded-sm border-2 border-[var(--s-seeking-funds)] bg-[var(--s-seeking-funds)] text-white",
  "in-progress":
    "rounded-sm border-2 border-[var(--s-in-progress)] bg-[var(--s-in-progress)] text-white",
  completed:
    "rounded-sm border-2 border-[var(--s-completed)] bg-[var(--s-completed)] text-white outline-2 outline-offset-1 outline-[var(--s-completed)]",
  "on-hold":
    "rounded-sm border-2 border-[var(--s-on-hold)] bg-[repeating-linear-gradient(135deg,var(--s-on-hold)_0_4px,color-mix(in_srgb,var(--s-on-hold)_80%,black)_4px_8px)] text-white",
  advocating: "border-2 border-[var(--s-advocating)] text-[var(--s-advocating)] rounded-full",
};

type StatusBadgeProps = {
  status: ProjectStatus;
  /** Shown after the label for On hold, e.g. "waiting for land title". */
  reason?: string;
  className?: string;
};

/**
 * A status mark: a small plate with the icon, then the label in ink.
 * No box around the label, so it never looks like a button, and no
 * brand hue, so the campaign and the Fund share it without blurring.
 */
export function StatusBadge({ status, reason, className }: StatusBadgeProps) {
  const Icon = ICONS[status];
  return (
    <span
      className={cx(
        "inline-flex max-w-full items-center gap-2 text-sm leading-tight font-bold text-ink",
        className,
      )}
    >
      <span
        className={cx("inline-flex size-7 shrink-0 items-center justify-center", PLATE[status])}
      >
        <Icon size={16} strokeWidth={2.5} />
      </span>
      <span>
        <span className="sr-only">Status: </span>
        {STATUS_LABELS[status]}
        {status === "on-hold" && reason ? <span className="font-medium">: {reason}</span> : null}
      </span>
    </span>
  );
}

/**
 * A promise's status (promise tracker): the plate of the project status it reads like
 * (Not started = Idea's dashed outline, Done = Completed, Changed = On hold's stripes),
 * with the promise's own words.
 */
export function PromiseStatusBadge({
  status,
  className,
}: {
  status: PromiseStatus;
  className?: string;
}) {
  return (
    <PlateBadge
      plate={PROMISE_STATUS_PLATES[status]}
      label={PROMISE_STATUS_LABELS[status]}
      className={className}
    />
  );
}

/**
 * A reported problem's status (the Issues list), with the plate it reads like (Reported =
 * Idea's dashed outline, Passed to the authorities = Advocating, Fixed = Completed...).
 */
export function IssueStatusBadge({
  status,
  className,
}: {
  status: IssueStatus;
  className?: string;
}) {
  return (
    <PlateBadge
      plate={ISSUE_STATUS_PLATES[status]}
      label={ISSUE_STATUS_LABELS[status]}
      className={className}
    />
  );
}

/** A plate with its icon, then words of its own (promises and issues). */
function PlateBadge({
  plate,
  label,
  className,
}: {
  plate: ProjectStatus;
  label: string;
  className?: string;
}) {
  const Icon = ICONS[plate];
  return (
    <span
      className={cx(
        "inline-flex max-w-full items-center gap-2 text-sm leading-tight font-bold text-ink",
        className,
      )}
    >
      <span className={cx("inline-flex size-7 shrink-0 items-center justify-center", PLATE[plate])}>
        <Icon size={16} strokeWidth={2.5} />
      </span>
      <span>
        <span className="sr-only">Status: </span>
        {label}
      </span>
    </span>
  );
}

/** A plain label tag, e.g. SAMPLE. Outlined in ink, never coloured. */
export function Tag({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx("tag", className)}>{children}</span>;
}

export function SampleTag({ className }: { className?: string }) {
  return (
    <Tag className={className}>
      <span aria-hidden="true">Sample</span>
      <span className="sr-only">(sample data, not real)</span>
    </Tag>
  );
}
