import type { ReactNode } from "react";
import { Breadcrumbs, type Crumb } from "@/components/ui";

/**
 * The top of an inner page: where you are, the page's one h1, a short line on what the
 * page is, and an optional small line under the title (a Kwéyòl touch or a label).
 */
export function PageHeader({
  crumbs,
  kicker,
  title,
  lead,
  children,
}: {
  crumbs: readonly Crumb[];
  kicker?: ReactNode;
  title: ReactNode;
  lead?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="mb-8">
      <Breadcrumbs items={crumbs} className="mb-3" />
      <h1 className="display text-4xl leading-[1.02] text-balance break-words hyphens-auto text-night">
        {title}
      </h1>
      {kicker ? <p className="mt-2 text-lg font-semibold text-ink-muted">{kicker}</p> : null}
      {lead ? <p className="mt-3 max-w-[55ch] text-lg text-pretty sm:text-xl">{lead}</p> : null}
      {children}
    </header>
  );
}
