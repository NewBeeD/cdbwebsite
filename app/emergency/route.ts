import { after, connection, type NextRequest } from "next/server";
import { clientIp, isHoneypotTripped } from "@/lib/contact";
import { senderHash } from "@/lib/contact.server";
import { donateHref } from "@/lib/donate";
import { parseCheckRequest, type CheckValues } from "@/lib/emergency";
import { renderEmergencyPage, type CheckFormState } from "@/lib/emergency-page";
import {
  checkRequestRate,
  getEmergencyItems,
  getReliefProject,
  notifyCheckRequest,
  saveCheckRequest,
} from "@/lib/emergency.server";
import { everyDollarHref } from "@/lib/every-dollar";
import { getLatestChange } from "@/lib/last-updated.server";
import { absoluteUrl, EMERGENCY_HREF, facebookUrl, SITE, siteUrl } from "@/lib/site";
import { getSiteSettings, getWhatsAppChannelUrl } from "@/lib/site-settings";

// The emergency page (Prompt 4.4): one small HTML document, no JavaScript, so it loads on
// 2G and on any phone. It lives outside the (site) frame on purpose: the frame's scripts,
// styles and fonts alone weigh many times the 30 KB budget. GET draws the page; POST takes
// the "Check on someone" form (a plain HTML form, so it works with JavaScript off).

/** Never fails: whatever the database can't give, the page goes without (and says so). */
async function settle<T>(promise: Promise<T>, fallback: T, what: string): Promise<[T, boolean]> {
  try {
    return [await promise, true];
  } catch (error) {
    console.error(`Emergency page: could not read ${what}`, error);
    return [fallback, false];
  }
}

async function page(check: CheckFormState, status = 200, cache = "no-store"): Promise<Response> {
  await connection();
  const [[settings], [items, itemsOk], [relief], [lastUpdated], whatsappUrl] = await Promise.all([
    settle(getSiteSettings(), null, "site settings"),
    settle(getEmergencyItems(), [], "the emergency items"),
    settle(getReliefProject(), null, "the Relief project"),
    settle(getLatestChange(["emergency"]), null, "the last change"),
    getWhatsAppChannelUrl(),
  ]);
  const html = renderEmergencyPage({
    siteName: SITE.name,
    url: absoluteUrl(EMERGENCY_HREF),
    emergency: {
      on: settings?.emergencyMode ?? false,
      message: settings?.emergencyMessage ?? null,
      postedAt: settings?.updatedAt ?? null,
    },
    items,
    unavailable: !itemsOk,
    relief: relief
      ? {
          donateHref: donateHref(relief.slug),
          moneyHref: everyDollarHref({ scope: "restricted", project: relief.slug }),
        }
      : null,
    whatsappUrl,
    facebookUrl: facebookUrl(),
    lastUpdated,
    check,
  });
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": cache,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
    },
  });
}

export async function GET(request: NextRequest) {
  const sent = request.nextUrl.searchParams.get("check") === "sent";
  // A minute in the phone's own cache saves data on a weak signal (never the "sent" view).
  return page(
    sent ? { kind: "sent" } : { kind: "idle" },
    200,
    sent ? "no-store" : "private, max-age=60",
  );
}

/** A form posted from another site is refused (a browser always sends Origin on POST). */
function fromThisSite(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const host = new URL(origin).host;
    return host === request.headers.get("host") || host === new URL(siteUrl()).host;
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  if (!fromThisSite(request)) return new Response("Forbidden", { status: 403 });
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return page(
      { kind: "refused", message: "That didn't arrive. Please try again.", values: {} },
      400,
    );
  }
  const sentView = () =>
    new Response(null, {
      status: 303,
      headers: { Location: `${EMERGENCY_HREF}?check=sent#check` },
    });

  // Bots fill the hidden field: they get the "sent" page, and nothing is saved.
  if (isHoneypotTripped(form)) return sentView();

  const parsed = parseCheckRequest(form);
  if (!parsed.ok) {
    return page({ kind: "invalid", errors: parsed.errors, values: parsed.values }, 400);
  }
  const values: CheckValues = Object.fromEntries(
    Object.entries(parsed.value).map(([k, v]) => [k, v ?? ""]),
  );

  const hash = senderHash(clientIp(request.headers));
  let id: string;
  try {
    const verdict = await checkRequestRate(hash);
    if (verdict !== "ok") {
      const message =
        verdict === "busy"
          ? "Many requests are arriving just now. Please try again in an hour, or message us on WhatsApp."
          : "You have sent several requests in a short time. Please wait a little, or message us on WhatsApp.";
      return page({ kind: "refused", message, values }, 429);
    }
    id = await saveCheckRequest(parsed.value, hash);
  } catch (error) {
    console.error("Emergency page: could not save a check request", error);
    const message =
      "Your request couldn't be sent just now. Please try again in a few minutes, or message us on WhatsApp.";
    return page({ kind: "refused", message, values }, 503);
  }

  after(() => notifyCheckRequest(id));
  return sentView();
}
