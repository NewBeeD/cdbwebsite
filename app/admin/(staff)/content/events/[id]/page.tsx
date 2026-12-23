import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Banner, Breadcrumbs, Link, Tag } from "@/components/ui";
import { canManageContent } from "@/lib/auth/roles";
import { requireStaff } from "@/lib/auth/staff";
import { dominicaParts, isUuid } from "@/lib/content-admin";
import { getEventAdmin } from "@/lib/content-admin.server";
import { deleteEvent } from "../../actions";
import { DeleteForm } from "../../../_components/form-bits";
import { EventForm } from "../../_components/content-forms";

export const metadata: Metadata = { title: "Event" };

export default async function EventAdminPage({
  params,
  searchParams,
}: PageProps<"/admin/content/events/[id]">) {
  const staff = await requireStaff("content");
  if (!canManageContent(staff.roles)) redirect("/admin/content?denied=edit");
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!isUuid(id)) notFound();
  const event = await getEventAdmin(id);
  if (!event) notFound();
  const start = dominicaParts(event.startsAt);
  const end = event.endsAt ? dominicaParts(event.endsAt) : null;

  return (
    <main className="flex flex-col gap-6">
      <Breadcrumbs
        items={[
          { href: "/admin/content", label: "News and events" },
          { href: "/admin/content/events", label: "Events" },
          { label: event.title },
        ]}
      />
      {query.saved ? <Banner variant="success" title="Event saved." /> : null}
      <h1 className="text-3xl font-bold">{event.title}</h1>
      <p className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
        <Tag>{event.approved ? "On the Events page" : "Hidden: waiting for approval"}</Tag>
        {event.approvedBy ? <span>Approved by {event.approvedBy.displayName}</span> : null}
        {event.submittedByName ? <span>· Sent in by {event.submittedByName} (private)</span> : null}
      </p>
      {event.approved ? (
        <p>
          <Link href="/events">See the Events page</Link>
        </p>
      ) : null}
      <EventForm
        initial={{
          id: event.id,
          title: event.title,
          description: event.description,
          type: event.type,
          startDay: start.day,
          startTime: start.time,
          endDay: end && end.day !== start.day ? end.day : "",
          endTime: end?.time ?? "",
          place: event.place,
          village: event.village,
          audience: event.audience,
          organiser: event.organiser,
          contactName: event.contactName,
          contactPhone: event.contactPhone,
          isFree: event.isFree,
          approved: event.approved,
          recap: event.recap,
          isSample: event.isSample,
        }}
      />
      <DeleteForm action={deleteEvent} hidden={{ eventId: event.id }} what="this event" />
    </main>
  );
}
