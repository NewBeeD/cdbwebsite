import NextLink from "@/components/ui/NextLink";
import { Card, SampleTag } from "@/components/ui";
import { PinIcon } from "@/components/ui/icons";
import type { PlanMeta } from "@/lib/manifesto";
import { placeLabel } from "@/lib/places";

/** One of the seven plans on /plan: its painted number, its name (the link) and one line. */
export function PlanTile({ plan }: { plan: PlanMeta }) {
  return (
    <Card as="li" className="flex gap-4">
      <span
        aria-hidden="true"
        className="paint w-10 shrink-0 self-start border-b-4 border-data text-center text-5xl leading-[0.9] text-data"
      >
        {plan.number}
      </span>
      <div className="min-w-0">
        <h3 className="text-lg leading-snug font-bold text-balance">
          <NextLink
            href={`/plan/${plan.slug}`}
            className="inline-block py-2 text-action underline decoration-[1.5px] underline-offset-[0.2em] hover:text-action-hover hover:decoration-[3px]"
          >
            <span className="sr-only">Plan {plan.number}: </span>
            {plan.title}
          </NextLink>
        </h3>
        <p className="mt-1 text-pretty">{plan.summary}</p>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <PinIcon size={16} className="shrink-0" />
            {placeLabel(plan.villages)}
          </span>
          {plan.sample ? <SampleTag /> : null}
        </p>
      </div>
    </Card>
  );
}
