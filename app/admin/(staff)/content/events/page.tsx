import type { Metadata } from "next";
import NextLink from "next/link";
import { redirect } from "next/navigation";
import {
  Banner,
  Breadcrumbs,
  ButtonLink,
  EmptyState,
  SampleTag,
  Tag,
  LINK_CLASSES,
} from "@/components/ui";
import { canManageContent } from "@/lib/auth/roles";
import { requireStaff } from "@/lib/auth/staff";
import { getEventList } from "@/lib/content-admin.server";
import { formatDate, formatEventWhen } from "@/lib/dates";
import { EVENT_TYPE_LABELS } from "@/lib/events";

export const metadata: Metadata = { title: "Events" };

export default async function EventsAdminPage({
  searchParams,
}: PageProps<"/admin/content/events">) {
  const staff = await requireStaff("content");
  if (!canManageContent(staff.roles)) redirect("/admin/content?denied=edit");
  const [events, params] = await Promise.all([getEventList(), searchParams]);
  const waiting = events.filter((e) => !e.approved);
  const shown = events.filter((e) => e.approved);

  const row = (e: (typeof events)[number]) => (
    <li key={e.id} className="flex flex-col gap-1 py-3">
      <p className="font-bold">
        <NextLink href={`/admin/content/events/${e.id}`} className={LINK_CLASSES}>
          {e.title}
        </NextLink>{" "}
        {e.isSample ? <SampleTag /> : null}
      </p>
      <p className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
        <Tag>{EVENT_TYPE_LABELS[e.type]}</Tag>
        {formatEventWhen(e.startsAt, e.endsAt)} · {e.place}
        {e.dateToConfirm ? <Tag>Date to be confirmed</Tag> : null}
        {e.submittedByName ? (
          <span>
            · sent in by {e.submittedByName}
            {e.submittedAt ? ` on ${formatDate(e.submittedAt)}` : ""}
          </span>
        ) : null}
        {e.ended && !e.recap ? <span>· needs a recap</span> : null}
      </p>
    </li>
  );

  return (
    <main className="flex flex-col gap-6">
      <Breadcrumbs
        items={[{ href: "/admin/content", label: "News and events" }, { label: "Events" }]}
      />
      {params.deleted ? <Banner variant="success" title="Event deleted." /> : null}
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-bold">Events</h1>
        <ButtonLink href="/admin/content/events/new" className="self-start">
          Add an event
        </ButtonLink>
      </header>
      <section aria-labelledby="waiting-heading" className="flex flex-col gap-2">
        <h2 id="waiting-heading" className="text-2xl font-bold">
          Waiting for approval ({waiting.length})
        </h2>
        <p className="max-w-[65ch] text-ink-muted">
          Events sent in through &ldquo;Submit your event&rdquo; land here, hidden. Open one to see
          who sent it, check the details, then approve or delete it.
        </p>
        {waiting.length ? (
          <ul className="flex flex-col divide-y-2 divide-rule-soft">{waiting.map(row)}</ul>
        ) : (
          <p className="text-ink-muted">Nothing is waiting.</p>
        )}
      </section>
      <section aria-labelledby="shown-heading" className="flex flex-col gap-2">
        <h2 id="shown-heading" className="text-2xl font-bold">
          On the Events page
        </h2>
        {shown.length ? (
          <ul className="flex flex-col divide-y-2 divide-rule-soft">{shown.map(row)}</ul>
        ) : (
          <EmptyState title="No events yet">Add the first one.</EmptyState>
        )}
      </section>
    </main>
  );
}
