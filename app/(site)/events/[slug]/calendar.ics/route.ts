import { connection, type NextRequest } from "next/server";
import { getPublicEvent } from "@/lib/home.server";
import { buildIcs } from "@/lib/ics";
import { VILLAGE_LABELS } from "@/lib/places";
import { absoluteUrl, siteUrl } from "@/lib/site";

// "Add to my calendar": one approved event as an .ics file. Unapproved or unknown events
// get a plain 404, so a submitted event can't be fetched before it is approved.
export async function GET(_req: NextRequest, ctx: RouteContext<"/events/[slug]/calendar.ics">) {
  await connection();
  const { slug } = await ctx.params;

  let event;
  try {
    event = await getPublicEvent(slug);
  } catch (error) {
    console.error("Calendar file: could not load the event", error);
    return new Response("The event couldn't be loaded just now. Please try again soon.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  if (!event) {
    return new Response("No such event.", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const village = event.village ? VILLAGE_LABELS[event.village] : null;
  const location =
    village && !event.place.toLowerCase().includes(village.toLowerCase())
      ? `${event.place}, ${village}, Dominica`
      : `${event.place}, Dominica`;

  const ics = buildIcs({
    uid: `${event.slug}@${new URL(siteUrl()).host}`,
    title: event.title,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    location,
    description: event.description,
    url: absoluteUrl(`/events/${event.slug}`),
  });

  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${event.slug}.ics"`,
      "Cache-Control": "public, max-age=300",
    },
  });
}
