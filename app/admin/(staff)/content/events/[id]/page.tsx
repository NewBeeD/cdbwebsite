import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Banner, Breadcrumbs, Link, Tag } from "@/components/ui";
import { canManageContent } from "@/lib/auth/roles";
import { requireStaff } from "@/lib/auth/staff";
import { dominicaParts, isUuid } from "@/lib/content-admin";
import { getEventAdmin, getPhotoConsents } from "@/lib/content-admin.server";
import { dbDay, formatDateTime } from "@/lib/dates";
import { eventPath } from "@/lib/events";
import { dominicaToday } from "@/lib/money-entry";
import { approveEvent, deleteEvent } from "../../actions";
import { ActionButton, DeleteForm } from "../../../_components/form-bits";
import { Notice } from "../../../_components/notice";
import { PhotoAdminList } from "../../../_components/photo-admin";
import { AddEventPhotoForm, EventForm } from "../../_components/content-forms";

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
  const today = dominicaToday();
  const consents = (await getPhotoConsents(today)).map((c) => ({
    ...c,
    givenOn: dbDay(c.givenOn),
  }));
  const returnTo = `/admin/content/events/${event.id}`;
  const contact = event.submittedContact;
  const contactHref = contact
    ? contact.includes("@")
      ? `mailto:${contact}`
      : `tel:${contact.replace(/[^\d+]/g, "")}`
    : null;

  return (
    <main className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <Breadcrumbs
          items={[
            { href: "/admin/content", label: "News and events" },
            { href: "/admin/content/events", label: "Events" },
            { label: event.title },
          ]}
        />
        {query.saved ? <Banner variant="success" title="Event saved." /> : null}
        <Notice code={query.notice} />
        <h1 className="text-3xl font-bold">{event.title}</h1>
        <p className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
          <Tag>{event.approved ? "On the Events page" : "Hidden: waiting for approval"}</Tag>
          {event.dateToConfirm ? <Tag>Date to be confirmed</Tag> : null}
          {event.approvedBy ? <span>Approved by {event.approvedBy.displayName}</span> : null}
        </p>
        {event.approved ? (
          <p>
            <Link href={eventPath(event.slug)}>See the event&apos;s page</Link>
          </p>
        ) : null}
      </div>

      {event.submittedAt ? (
        <section
          aria-labelledby="sender-heading"
          className="flex flex-col gap-2 rounded-md border-2 border-rule-soft bg-ground-2 p-4"
        >
          <h2 id="sender-heading" className="text-xl font-bold">
            Sent in through &ldquo;Submit your event&rdquo; (private)
          </h2>
          <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[10rem_minmax(0,1fr)]">
            <dt className="font-semibold">Sent by</dt>
            <dd>{event.submittedByName}</dd>
            <dt className="font-semibold">Phone or email</dt>
            <dd>
              {contactHref ? (
                <a href={contactHref} className="font-semibold text-action underline">
                  {contact}
                </a>
              ) : null}
            </dd>
            <dt className="font-semibold">Sent</dt>
            <dd>{formatDateTime(event.submittedAt)}</dd>
            {event.submittedNote ? (
              <>
                <dt className="font-semibold">Their note</dt>
                <dd className="whitespace-pre-line">{event.submittedNote}</dd>
              </>
            ) : null}
          </dl>
          <p className="text-sm text-ink-muted">
            Never shown on the website. Check the details with them, correct anything below, then
            approve it. Not suitable? Delete it at the bottom of the page.
          </p>
          {event.approved ? null : (
            <ActionButton
              action={approveEvent}
              hidden={{ eventId: event.id, returnTo }}
              variant="primary"
            >
              Approve: put it on the calendar
            </ActionButton>
          )}
        </section>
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
          dateToConfirm: event.dateToConfirm,
          approved: event.approved,
          recap: event.recap,
          isSample: event.isSample,
        }}
      />

      <section aria-labelledby="photos-heading" className="flex flex-col gap-4">
        <h2 id="photos-heading" className="text-2xl font-bold">
          Photos from the event
        </h2>
        <p className="max-w-[65ch] text-ink-muted">
          Public photos show on the event&apos;s own page. A photo with people in it goes public
          only with their permission on record (a parent&apos;s for a child).
        </p>
        <PhotoAdminList
          photos={event.photos.map((p) => ({
            id: p.id,
            caption: p.caption,
            stage: null,
            takenOn: p.takenOn ? dbDay(p.takenOn) : null,
            isPublic: p.isPublic,
            showsPeople: p.showsPeople,
            consentName: p.photoConsent?.subjectName ?? null,
            consentWithdrawn: Boolean(p.photoConsent?.withdrawnOn),
          }))}
          consents={consents}
          today={today}
          returnTo={returnTo}
        />
        <details className="rounded-md border-2 border-rule-soft p-4">
          <summary className="inline-flex min-h-11 cursor-pointer items-center font-bold">
            Add a photo
          </summary>
          <div className="mt-3">
            <AddEventPhotoForm eventId={event.id} consents={consents} today={today} />
          </div>
        </details>
      </section>

      <DeleteForm action={deleteEvent} hidden={{ eventId: event.id }} what="this event" />
    </main>
  );
}
