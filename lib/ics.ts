/**
 * "Add to calendar": one event as an iCalendar (.ics) file (RFC 5545), which phones open
 * straight into Google Calendar or the built-in calendar app. No outside service involved.
 */

export type CalendarEvent = {
  /** Stable id, so adding the same event twice updates it instead of doubling it. */
  uid: string;
  title: string;
  startsAt: Date;
  /** Left out when no end time is known (the calendar shows just the start). */
  endsAt?: Date | null;
  location?: string | null;
  description?: string | null;
  /** The event's page, for "more details". */
  url?: string | null;
};

/** 2026-12-28T16:00:00.000Z -> "20261228T160000Z" (UTC, which every calendar accepts). */
export function icsDateTime(d: Date): string {
  return d
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

/** Escape text values: backslash, semicolon, comma and newlines. */
export function icsEscape(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n");
}

/**
 * Lines longer than 75 bytes are folded: broken and continued on the next line after a
 * space. Counted in UTF-8 bytes, never splitting a character (Kwéyòl accents included).
 */
export function icsFold(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  for (const ch of line) {
    const size = encoder.encode(ch).length;
    // The first line may hold 75 bytes; continuation lines start with a space, so 74 more.
    const limit = parts.length === 0 ? 75 : 74;
    if (bytes + size > limit) {
      parts.push(current);
      current = "";
      bytes = 0;
    }
    current += ch;
    bytes += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/** The whole .ics file, CRLF line endings as the standard requires. */
export function buildIcs(event: CalendarEvent, now: Date = new Date()): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Danphil Daniel//Colihaut Constituency//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${icsEscape(event.uid)}`,
    `DTSTAMP:${icsDateTime(now)}`,
    `DTSTART:${icsDateTime(event.startsAt)}`,
    ...(event.endsAt && event.endsAt > event.startsAt
      ? [`DTEND:${icsDateTime(event.endsAt)}`]
      : []),
    `SUMMARY:${icsEscape(event.title)}`,
    ...(event.location ? [`LOCATION:${icsEscape(event.location)}`] : []),
    ...(event.description ? [`DESCRIPTION:${icsEscape(event.description)}`] : []),
    ...(event.url ? [`URL:${event.url}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lines.map(icsFold).join("\r\n")}\r\n`;
}
