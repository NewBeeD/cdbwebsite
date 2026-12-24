/**
 * The emergency page as one small HTML document (plan: "a very light emergency page, text
 * only, loads on 2G"). No JavaScript, no images, no web fonts, no stylesheet to fetch: the
 * few styles sit inline, so the whole page is one request, well under 30 KB. Pure (a string
 * from data), so its size and its escaping are unit-tested. Served by app/emergency/route.ts.
 */

import { formatDateTime } from "./dates";
import {
  CHECK_LIMITS,
  EMERGENCY_KINDS,
  groupByVillage,
  KIND_SECTIONS,
  statusLabel,
  telHref,
  villageHeading,
  type CheckErrors,
  type CheckValues,
  type EmergencyItem,
} from "./emergency";
import { HONEYPOT_FIELD } from "./contact";
import { KWEYOL, KWEYOL_LANG } from "./kweyol";
import { VILLAGES } from "./projects";

/** The budget the page is held to (bytes of HTML, the page's only file). */
export const EMERGENCY_PAGE_BUDGET = 30_000;

export type CheckFormState =
  | { kind: "idle" }
  | { kind: "sent" }
  | { kind: "invalid"; errors: CheckErrors; values: CheckValues }
  | { kind: "refused"; message: string; values: CheckValues };

export type EmergencyPageInput = {
  siteName: string;
  /** The absolute URL of this page, for the link preview and the share link. */
  url: string;
  emergency: { on: boolean; message: string | null; postedAt: Date | null };
  items: readonly EmergencyItem[];
  /** True when the lists could not be read (the page still loads, and says so). */
  unavailable?: boolean;
  /** Links for relief gifts, when the Relief project is set up. */
  relief: { donateHref: string; moneyHref: string } | null;
  whatsappUrl: string | null;
  facebookUrl: string | null;
  lastUpdated: Date | null;
  check: CheckFormState;
};

/** Escape text for HTML (element text and quoted attribute values). */
export function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Line breaks the admin typed, kept (after escaping). */
const lines = (value: string) => esc(value).replace(/\n/g, "<br>");

const STYLE = `
*{box-sizing:border-box}
body{margin:0;font:1.125rem/1.55 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#111;background:#fff}
p,li{text-wrap:pretty}
.w{max-width:42rem;margin:0 auto;padding:0 1rem}
header{border-bottom:4px solid #111;padding:.75rem 0}
header p{margin:0}
h1{font-size:1.875rem;line-height:1.15;margin:1rem 0 .5rem}
h2{font-size:1.4rem;line-height:1.2;border-top:3px solid #111;padding-top:.75rem;margin:2rem 0 .5rem}
h3{font-size:1.15rem;margin:1.25rem 0 .25rem}
a{color:#0a4a94;text-decoration-thickness:2px;text-underline-offset:.15em}
a:focus,input:focus,select:focus,textarea:focus,button:focus{outline:3px solid #111;outline-offset:2px}
.alert{border:4px solid #111;background:#fff2b8;padding:.75rem 1rem;margin:1rem 0}
.alert strong{display:block;font-size:1.25rem}
.calm{border:2px solid #555;padding:.75rem 1rem;margin:1rem 0}
.jump a,footer a,#backup+p+ul a,header a{display:inline-block;min-height:44px;line-height:44px}
.jump a{margin-right:1rem}
ul.l{list-style:none;padding:0;margin:0}
ul.l li{border-bottom:1px solid #888;padding:.6rem 0}
.n{font-weight:700}
.s{font-weight:700;text-transform:uppercase;letter-spacing:.02em}
.tel{display:inline-block;min-height:44px;line-height:44px;font-weight:700;font-size:1.25rem}
.m{color:#3d3d3d;font-size:1rem}
label{display:block;font-weight:700;margin-top:1rem}
.h{display:block;font-weight:400;font-size:1rem;color:#3d3d3d}
input,select,textarea{font:inherit;width:100%;min-height:48px;padding:.5rem;border:2px solid #111;border-radius:4px;background:#fff;color:#111}
button{font:inherit;font-weight:700;min-height:48px;padding:.5rem 1.5rem;margin-top:1.25rem;background:#111;color:#fff;border:0;border-radius:4px}
.e{color:#9b0000;font-weight:700;margin:.25rem 0 0}
.ok{border:4px solid #0d5c2e;padding:.75rem 1rem}
.hp{position:absolute;left:-10000px;width:1px;height:1px;overflow:hidden}
footer{border-top:4px solid #111;margin-top:2.5rem;padding:1rem 0 2rem}
`
  .replace(/\n/g, "")
  .trim();

function phoneLink(phone: string): string {
  const href = telHref(phone);
  return href ? `<a class="tel" href="${esc(href)}">${esc(phone)}</a>` : esc(phone);
}

function itemLine(item: EmergencyItem): string {
  const status = statusLabel(item.kind, item.status);
  const parts = [
    `<span class="n">${esc(item.name)}</span>${item.isSample ? " (SAMPLE)" : ""}`,
    status ? ` <span class="s">${esc(status)}</span>` : "",
    item.phone ? `<br>${phoneLink(item.phone)}` : "",
    item.details ? `<br>${lines(item.details)}` : "",
  ];
  return `<li>${parts.join("")}</li>`;
}

function kindSection(kind: (typeof EMERGENCY_KINDS)[number], items: readonly EmergencyItem[]) {
  const { heading, anchor } = KIND_SECTIONS[kind];
  const groups = groupByVillage(items.filter((i) => i.kind === kind));
  const body = groups.length
    ? groups
        .map(
          (g) => `<h3>${esc(g.heading)}</h3><ul class="l">${g.items.map(itemLine).join("")}</ul>`,
        )
        .join("")
    : `<p>Nothing listed yet. Check the WhatsApp channel for news.</p>`;
  return `<h2 id="${anchor}">${esc(heading)}</h2>${body}`;
}

function fieldHtml(opts: {
  name: keyof typeof CHECK_LIMITS | "village";
  label: string;
  hint?: string;
  values: CheckValues;
  errors: CheckErrors;
  required?: boolean;
  type?: string;
  autocomplete?: string;
  multiline?: boolean;
}): string {
  const { name, label, hint, values, errors, required, type = "text", autocomplete } = opts;
  const id = `f-${name}`;
  const error = errors[name];
  const described = [hint ? `${id}-h` : "", error ? `${id}-e` : ""].filter(Boolean).join(" ");
  const common = `id="${id}" name="${name}"${required ? " required" : ""}${
    described ? ` aria-describedby="${described}"` : ""
  }${error ? ` aria-invalid="true"` : ""}`;
  const value = values[name] ?? "";
  let control: string;
  if (name === "village") {
    control = `<select ${common}><option value="">Choose their village</option>${VILLAGES.map(
      (v) =>
        `<option value="${v}"${value === v ? " selected" : ""}>${esc(villageHeading(v))}</option>`,
    ).join("")}</select>`;
  } else if (opts.multiline) {
    control = `<textarea ${common} rows="3" maxlength="${CHECK_LIMITS[name]}">${esc(value)}</textarea>`;
  } else {
    control = `<input ${common} type="${type}" maxlength="${CHECK_LIMITS[name]}"${
      autocomplete ? ` autocomplete="${autocomplete}"` : ""
    } value="${esc(value)}">`;
  }
  return `<label for="${id}">${esc(label)}${hint ? `<span class="h" id="${id}-h">${esc(hint)}</span>` : ""}</label>${control}${
    error ? `<p class="e" id="${id}-e">${esc(error)}</p>` : ""
  }`;
}

function checkSection(state: CheckFormState): string {
  const intro = `<h2 id="check">Check on someone</h2>
<p>Living away and can&#39;t reach a relative in Colihaut, Dublanc (including Syndicate) or Bioche? Tell us who, and a volunteer will try to check on them and let you know.</p>
<p><strong>Private.</strong> Only the admin and our volunteers see your request. It is never shown on the website.</p>
<p><strong>In danger now?</strong> Call an emergency number above first.</p>`;
  if (state.kind === "sent") {
    return `${intro}<div class="ok" role="status"><p><strong>Thank you. Your request has reached our volunteers.</strong></p><p>We will contact you when someone has checked. You can <a href="/emergency#check">send another request</a>.</p></div>`;
  }
  const values = state.kind === "idle" ? {} : state.values;
  const errors = state.kind === "invalid" ? state.errors : {};
  const top =
    state.kind === "invalid"
      ? `<p class="e" role="alert">Please check the answers marked below.</p>`
      : state.kind === "refused"
        ? `<p class="e" role="alert">${esc(state.message)}</p>`
        : "";
  const f = (o: Omit<Parameters<typeof fieldHtml>[0], "values" | "errors">) =>
    fieldHtml({ ...o, values, errors });
  return `${intro}<form method="post" action="/emergency#check">${top}
${f({ name: "personName", label: "Name of the person to check on", required: true })}
${f({ name: "village", label: "Their village", required: true })}
${f({ name: "whereabouts", label: "Where to find them", hint: "The area, street or a landmark, like “by the church in Syndicate”.", required: true })}
${f({ name: "personPhone", label: "Their phone number (optional)", type: "tel" })}
${f({ name: "note", label: "Anything volunteers should know (optional)", hint: "Health needs, medicines, getting around.", multiline: true })}
${f({ name: "requesterName", label: "Your name", required: true, autocomplete: "name" })}
${f({ name: "requesterContact", label: "Your phone, WhatsApp number or email", hint: "So we can tell you what we found.", required: true })}
${f({ name: "relationship", label: "How you know them (optional)", hint: "Like “daughter” or “neighbour”." })}
<div class="hp" aria-hidden="true"><label for="f-hp">Leave this empty</label><input id="f-hp" name="${HONEYPOT_FIELD}" tabindex="-1" autocomplete="off"></div>
<button type="submit">Send the request</button></form>`;
}

/** The whole page, as a string of HTML. */
export function renderEmergencyPage(input: EmergencyPageInput): string {
  const { emergency, items } = input;
  const title = `Emergency information | ${input.siteName}`;
  const description =
    "Shelters by village, emergency numbers, road status, and where to get water and supplies in Colihaut, Dublanc (including Syndicate) and Bioche.";

  const notice = emergency.on
    ? `<div class="alert" role="region" aria-label="Emergency notice"><strong>Emergency update</strong>${
        emergency.message ? `<p>${lines(emergency.message)}</p>` : ""
      }${
        emergency.postedAt
          ? `<p class="m">Posted <time datetime="${emergency.postedAt.toISOString()}">${esc(formatDateTime(emergency.postedAt))}</time></p>`
          : ""
      }</div>`
    : `<div class="calm"><p><strong>No emergency right now.</strong> This page is kept ready for storm season. Check that your village&#39;s shelter and numbers are right, and <a href="/contact">tell us</a> if not.</p></div>`;

  const jump = [
    ...EMERGENCY_KINDS.map((k) => [KIND_SECTIONS[k].anchor, KIND_SECTIONS[k].heading]),
    ["check", "Check on someone"],
    ...(input.relief ? [["relief", "Give to relief"]] : []),
  ]
    .map(([a, h]) => `<a href="#${a}">${esc(h)}</a>`)
    .join("");

  const relief = input.relief
    ? `<h2 id="relief">Give to relief</h2>
<p>Relief gifts are kept in their own restricted books, with the same receipts, two-person approval and public reporting as every other dollar.</p>
<p><a href="${esc(input.relief.donateHref)}">How to give to relief</a> (larger page)</p>
<p><a href="${esc(input.relief.moneyHref)}">See every relief dollar, in and out</a> (larger page)</p>`
    : "";

  const backups = [
    input.whatsappUrl
      ? `<li><a href="${esc(input.whatsappUrl)}" rel="noopener noreferrer">WhatsApp updates channel</a></li>`
      : "",
    input.facebookUrl
      ? `<li><a href="${esc(input.facebookUrl)}" rel="noopener noreferrer">Facebook page</a></li>`
      : "",
  ].join("");

  const share = `https://wa.me/?text=${encodeURIComponent(`Emergency information for Colihaut, Dublanc and Bioche: ${input.url}`)}`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(input.url)}">
<link rel="icon" href="data:,">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(input.url)}">
<meta name="twitter:card" content="summary">
<meta name="theme-color" content="#111111">
<style>${STYLE}</style>
</head>
<body>
<header><div class="w"><p><a href="/">${esc(input.siteName)}</a> · Colihaut Constituency</p></div></header>
<main class="w">
<h1>Emergency information</h1>
<p><span lang="${KWEYOL_LANG}">${esc(KWEYOL.together.kw)}</span> (${esc(KWEYOL.together.en)}). A plain page that loads on a weak signal.</p>
${notice}
<nav aria-label="On this page" class="jump">${jump}</nav>
${input.unavailable ? `<p class="alert">The lists below couldn&#39;t be loaded just now. Try again in a few minutes, or check the WhatsApp channel.</p>` : ""}
${EMERGENCY_KINDS.map((k) => kindSection(k, items)).join("\n")}
${checkSection(input.check)}
${relief}
<h2 id="backup">If this site goes down</h2>
${backups ? `<p>The same news goes out on:</p><ul>${backups}</ul>` : ""}
</main>
<footer><div class="w">
<p>Last updated: ${
    input.lastUpdated
      ? `<time datetime="${input.lastUpdated.toISOString()}">${esc(formatDateTime(input.lastUpdated))}</time>`
      : "not yet"
  }</p>
<p><a href="${esc(share)}" rel="noopener noreferrer">Share this page on WhatsApp</a></p>
<p><a href="/">Go to the main site</a> (larger pages)</p>
</div></footer>
</body>
</html>
`;
}
