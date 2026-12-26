# CLAUDE.md

## What this project is

A transparency website for **Danphil Daniel, UWP Candidate**, **Colihaut Constituency** in Dominica, which covers three villages: **Colihaut**, **Dublanc (including Syndicate)** and **Bioche**.

- **Slogan:** Less talk. More service.
- **Secondary line:** Here to serve, not to be served.
- **Purpose:** Show every project, the manifesto, and every dollar raised and spent, with honest progress for active projects.

The site carries two identities:
1. **Danphil's political site** (manifesto, projects, updates, advocacy, events).
2. **The Constituency Development Fund**, independent of any party or government. It has its own name, mark and palette now, and later its own deployment, database and domain owned by the Fund.

Source of truth for scope and features: `Danphil Daniel Website Plan.md` (the plan). Build steps, in order: `Build Prompts.md`.

## Tech choices

| Topic | Choice |
|---|---|
| Framework | Next.js (App Router), TypeScript (strict) |
| Styling | Tailwind CSS, with design tokens from the Impeccable design pass |
| Database | Supabase (PostgreSQL), Prisma for app data access |
| Money safety | Enforced **inside the database** (triggers + permissions). Prisma's connection bypasses RLS, so RLS alone is not enough. |
| Logins | Supabase Auth, no public sign-up; TOTP two-factor required for admin, treasurer, reviewer, board_member, volunteer |
| Files | Supabase Storage. Original receipts and bank statements are private; only redacted receipts become public, and only after approval. |
| Hosting | Render Web Service, Next.js as Node server (`output: "standalone"`), `render.yaml` Blueprint. **Free instance for now** (sleeps after 15 idle min; migrations run in the build command because free has no pre-deploy step); move to paid before launch (RUNBOOK section 11). Scheduled tasks run as GitHub Actions (`.github/workflows/scheduled.yml`) until then. No Vercel-only features. |
| Tests | Vitest (logic, DB rules) and Playwright (360x740 phone + desktop) |
| Analytics | Plausible or Umami (privacy-friendly, no ad trackers) |
| Content | Sample data clearly marked **SAMPLE** until real content is ready |
| Party colours | Neutral, token-swappable palette until UWP permission is confirmed |

## Non-negotiable rules

**Money**
- Money entries are append-only. Never UPDATE or DELETE a transaction. Corrections are new entries linked by `correction_of`.
- The only allowed change to a transaction is pending -> approved, setting `approved_by` and `approved_at`.
- Nobody approves an entry they created, including the admin. Enforce it in the database, not only in the UI.
- Fund-bucket entries must be approved by a user with the `board_member` role.
- Every transaction has a bucket: `campaign`, `fund` or `restricted`. Restricted entries must name their project.
- Store amounts as integer **EC$ cents**, plus `original_currency`, `original_amount` and `fx_rate` (and fees).
- Only approved transactions are public.
- Never add buckets together without labelling the total clearly.
- The audit log is append-only and written by database triggers.

**Progress**
- Progress bars are calculated from milestones (weighted if weights exist, else equal shares). Never type a percentage by hand.
- Every bar can explain itself on tap ("3 of 5 milestones done: ...").
- Advocating projects show an action count ("5 actions taken, last one 12 Jan") instead of a bar.
- On-hold projects always show their reason.

**Privacy and consent**
- Show donor names only with recorded consent; otherwise "Anonymous donor".
- Never name individual workers without consent ("Labour: 3 workers, 2 days"). Businesses are always named.
- Redact receipts (account numbers, IDs, personal phones, home addresses) before they go public. Strip EXIF/location from every upload.
- Check photo consent before publishing photos of people; a parent's consent for children.
- Never store canvass or voter data.
- "Check on someone" requests, volunteer and donor lists are private, never public.

**Experience**
- Mobile first; readable at 320px wide. Light pages for weak data and cheap Android phones.
- Elder-friendly: big-text toggle, WCAG AA contrast minimum, touch targets at least 44px, simple menus.
- A WhatsApp share button and good link previews (Open Graph) on every content page.
- A "Last updated" date on every page, from the latest change to that page's data.
- Light Kwéyòl touches in headings and greetings, always alongside clear English.
- Status badges use an icon and text, never colour alone.

**Separation**
- Keep the campaign and the Fund separate in data (buckets) and in branding (`data-brand` theme).
- No attacks on opponents. Past-government-promise records need a source and a date.

## Sample data and facts

Sample data is labelled SAMPLE. Never invent real facts about Danphil, donors or projects. Use clearly marked `TODO` / `TODO-CONFIRM` placeholders instead. Leave policy blanks (`EC$___`) visible until they are decided.

## Folder layout

Next.js 16 with no `src/` folder; the `@/*` import alias points at the repo root. Next 16 differs from older versions: read `node_modules/next/dist/docs/` before using an unfamiliar API (see `AGENTS.md`). Cache Components is on, so a route that reads request data or the time must call `await connection()` (or use `"use cache"`). Read `params` inside `<Suspense>` (`params.then(...)`, as in `projects/[slug]` and `villages/[village]`), never awaited at the top of a page: Next 16.3+ instant-navigation checks flag it in dev.

```
app/                     routes (App Router); app/api/health = Render health check
components/ui/           design-system components ("Portrait and record"); import from "@/components/ui". Links: NextLink.tsx (next/link with prefetch off by default, so no data is spent on pages nobody opened; eslint bans "next/link" in components/ and app/(site)/)
components/site/         public frame: PublicFrame (header, menu, footer, emergency banner), PageFoot, Kweyol
components/home/         home page sections (each DB part streams in its own Suspense)
components/projects/     ProjectCard (status, place, plan, milestone bar or action tally, MoneyBar), Tracker (filtered list), StatusKey, ProjectDetail (the project page's sections)
components/money/        Every Dollar: EveryDollarLedger (books tabs, totals, lists, bank checks, CSV link), Charts (server-drawn HTML bars + table views), MonthlyReports (published report PDFs for the books shown); FundTotals (the Fund's own box on /fund) and FundLine (its one line inside the home money box)
components/plan/         plan tiles, linked projects, change history, PDF downloads, PlanPromises (a plan's promises)
components/news/         NewsList (URL filters, previews, pager, PostTags), FacebookVideo (client: tap to load the player), SignUpForm (client; Server Action in app/(site)/news/actions.ts)
components/promises/     PromiseTracker (tally, URL filters, list), PromiseList (one promise: status badge, reason, project/plan links, history in a <details>; PromiseStatusKey)
components/events/       EventCalendar (List / Month / Year plan views + village and type filters), EventCards (card, past line, compact row, facts with map link, .ics + WhatsApp), SubmitEventForm (client; Server Action in app/(site)/events/submit/actions.ts)
components/contact/      ContactForm (client; Server Action in app/(site)/contact/actions.ts)
components/donate/       Donate steps (choose campaign/project, bank/cash/abroad/online), OnlineGiftForm
components/villages/     VillageSections (one village page's sections: photos, projects, promises, events, news, needs, problems reported, groups, businesses)
components/get-involved/ VolunteerForm, IdeaForm, ReportForm (clients; Server Actions in app/(site)/get-involved/actions.ts), FormBits (honeypot + Turnstile, village options)
components/issues/       IssueList (one card per published report; IssueStatusKey), IssueTracker (tally, ?village=&status= filters, list)
components/content/      Todo / Confirm / MediaPlaceholder marks for MDX, SampleNotice, RichText (news post text), UpdatePhotos
content/                 written pages as MDX + YAML frontmatter: about.mdx, plan-overview.mdx, fund.mdx (/fund), manifesto/<slug>.mdx (+ index.ts registry), villages/<village>.mdx (welcome, needs, local groups; + index.ts). Words come from "Draft Manifesto Colihaut Constituency.pdf" (`draft: true`)
mdx-components.tsx       how MDX elements look (required by @next/mdx)
public/docs/             manifesto.pdf, brochure.pdf (placeholders; scripts/make-placeholder-pdf.mjs)
app/(site)/              public pages, all inside PublicFrame (app/(site)/layout.tsx)
app/emergency/route.ts   /emergency: plain HTML, no JS, under 30 KB, OUTSIDE the frame on purpose (GET page, POST "Check on someone")
app/opengraph-image.tsx  default link-preview image (and twitter-image.tsx); app/not-found.tsx
app/design/              dev-only specimen of every token and component (404 in production)
app/fonts/               the one self-hosted face (Schibsted Grotesk fixed at weight 800, basic Latin + heading accents, 12 KB; names, h1/h2 titles and big figures only; OFL.txt beside it)
lib/                     server and shared logic; *.test.ts unit tests sit beside the code
  db.ts                  Prisma client (pg adapter, server-only)
  design/                colour tokens as data (contrast-tested against globals.css), statuses, big-text boot
  progress.ts, money.ts, dates.ts   milestone progress, EC$ cents formatting, Dominica-time dates
  analytics.ts           Plausible/Umami script (NEXT_PUBLIC_ANALYTICS_*; off unless set), loaded by app/(site)/layout.tsx only (components/site/Analytics.tsx)
  error-report.ts        server error log line ("server_error") + throttled email/webhook alert; called from instrumentation.ts onRequestError
  cache-headers.ts       browser caching for public/ files and next/image (next.config.ts); link-cache.ts reuses signed photo links (lib/files.server.ts)
  security-headers.ts    CSP + nosniff, frame DENY, referrer, permissions, HSTS (https only); set in next.config.ts headers(), built from NEXT_PUBLIC_* at build time. Scripts allow 'unsafe-inline' (nonces would break Partial Prerendering); a new third-party script/image/frame origin must be added here
  site.ts                name, slogan, menu, policy links, siteUrl/absoluteUrl, env links (WhatsApp, Facebook)
  metadata.ts            pageMetadata(): title, canonical, Open Graph + Twitter tags for a content page
  og/                    renderShareImage() for opengraph-image files (+ the .woff that Satori needs)
  last-updated*.ts       "Last updated" = newest public change across named data sources
  home.ts, home.server.ts  home page choices (pure) and its cached reads
  ledger.ts              bank effect, book balance, summariseMoney (Raised - Spent = Balance)
  ics.ts                 "Add to calendar" .ics files
  places.ts              village labels, placeLabel(), DB status -> design status
  public-data.ts         PUBLIC_DATA_TAG, the cache tag for public page data
  site-settings.ts       cached site_settings read (emergency mode, WhatsApp link); getWhatsAppChannelUrl() (admin setting, else env)
  kweyol.ts              every Kwéyòl phrase in one place (TODO-CONFIRM by a speaker)
  content.ts, manifesto.ts  MDX frontmatter checks; PLAN_SLUGS (the eight plans of the Draft Manifesto, 25 Nov 2026; = projects.plan_slug)
  news.ts, news.server.ts  news (pure): ?village=&project=&page= filters, postExcerpt, parseVideoUrl (Facebook only) + facebookEmbedUrl, normaliseWhatsApp (E.164; 7 digits = Dominica), parseSignup + SIGNUP_CONSENT_TEXT, sendListCsv; reads (cached, public), sign-up writes (token hash, confirm, stop) and admin writes
  promises.ts, promises.server.ts  promise tracker (pure): statuses + words, ?village=&plan=&status= filters, groupForVillage, historyLines, parsePromise/parsePastPromise; reads (cached, public) and admin writes (withActor), promiseRefusal()
  villages.ts, villages.server.ts  village pages: paths, page names ("Dublanc and Syndicate"), frontmatter check (a need needs a source; groups are organisations), VILLAGE_LATEST_CHANGE_SQL (tested in last-updated.test.ts); that village's projects, events, posts, photos (cached)
  every-dollar.ts        Every Dollar rules: ?books=/?project= views, PUBLIC_LEDGER_SQL (approved only; tested on PGlite), sums, admin share, CSV
  every-dollar.server.ts cached ledger + reconciliation reads
  fund.server.ts         getFundMoney(): the Fund's own Raised/Spent/Balance (fund books only) for /fund
  money-entry.ts         admin money rules (pure): parseEntry (form + CSV rows), parseCorrection, exact cents and rates, labels
  money-import.ts        spreadsheet import: CSV parser, column map, previewImport (rows become PENDING entries)
  money-admin.server.ts  admin money reads/writes: entries, corrections, receipts + redaction, approvals, bank checks; refusalMessage()
  redaction.ts, upload-images.ts  redaction boxes (pure); sharp: cleanImage (strips EXIF/GPS, re-encodes), photoVariants (WebP copies), burnBoxes, cleanStatement
  photo-src.ts           PHOTO_WIDTHS (480, 960), photoSources(id): src + srcSet for a public photo's <img> (/files/<id>?w=)
  upload-pdf.ts          cleanPdf(): checks a PDF and saves it again without its hidden details (pdf-lib)
  reports.ts             monthly report rules (pure): parseReportRequest, buildReport (opening/closing balance, month entries, 6-month chart, bank checks, project lines), latestByMonth
  report-pdf.ts          draws the full report and the ONE-page notice-board sheet with pdf-lib standard fonts (pdfText() makes text WinAnsi-safe)
  reports.server.ts      report data (through PUBLIC_LEDGER_SQL), saveReports (two PDFs -> public documents), admin + public (cached) lists
  content-admin.ts       content admin rules (pure): parseProject/Milestone/Advocacy/Photo (consent check)/Update/Event/FileUpload/Settings, audit filters + field diff
  content-admin.server.ts content admin reads/writes (withActor): projects, milestones, advocacy, photos + consents, posts, events, files, settings, audit page
  emergency.ts           emergency rules (pure): item kinds/statuses (words per kind), groupByVillage, parseEmergencyItem, parseCheckRequest/Outcome, RELIEF_PROJECT_SLUG
  emergency-page.ts      renderEmergencyPage(): the whole /emergency page as an escaped HTML string, inline CSS (size-tested)
  emergency.server.ts    emergency items (cached), Relief project, check requests (save, rate limit, private admin list, outcome), emergencyRefusal()
  rich-text.ts           news post text: paragraphs, ## headings, - lists, **bold**, [links](https://…); data only, never HTML
  public-photos.ts       publicPhotoWhere(): public, and no people or a photo consent in force today
  plan.server.ts         a plan's linked projects (cached)
  projects.ts            tracker rules: URL filters (?village=&plan=&status=), status order, project money, volunteer totals
  projects.server.ts     tracker list and one project's page (cached; public data only, consent checked on read)
  files.server.ts        public file lookup + signed Storage links (served by app/files/[id])
  events.ts, events.server.ts   event types, eventWhere(), eventWhenText() ("date to be confirmed"), eventMapUrl(), splitEvents() (upcoming until it ends), ?view=&month=&year=&village=&type= filters, monthGrid (Sunday first), groupByDay/Month (Dominica days); cached list, month/year range read, one event page (with public photos)
  get-involved.ts, get-involved.server.ts  Get involved (pure): paths, VOLUNTEER_SKILLS + VOLUNTEER_CONSENT_TEXT, parseVolunteer / parseIdea / parseReport / parseIdeaReview, rate limits, staffEmail (no sender words); saves (no actor; report photo uploaded first, removed if the save fails), rate checks, notifyStaff, admin reads/writes (withActor), getInvolvedRefusal()
  issues.ts, issues.server.ts  the public Issues list (pure): kinds, statuses + plates (ISSUE_STATUS_PLATES), ?village=&status= filters, sortIssues (still open first), parseIssueModeration (photo check), issuePhotoSources; getPublicIssues() (cached, published only, never the reporter), findPublicIssuePhoto()
  event-submit.ts, event-submit.server.ts  "Submit your event": parseEventSubmission (wraps parseEvent; never approved/SAMPLE/recap, must be ahead), sender contact, rate limit, save (no actor), staff email
  contact.ts, contact.server.ts form rules, honeypot, rate limit (per-sender HMAC of IP, key per process), save + notify
  email.ts               email interface (EMAIL_PROVIDER=resend built in; off = log only)
  turnstile.ts           optional Cloudflare Turnstile (on only with both keys)
  donate.ts, donate.server.ts   ?for= choice, transfer reference, BANK_ACCOUNTS (TODO-CONFIRM), giving projects
  payments.ts            PaymentProvider interface + FEATURE_ONLINE_PAYMENTS flag (no provider registered yet)
  policies.ts            POLICY_SLUGS (= footer POLICY_LINKS); MDX in content/policies/
  auth/                  roles.ts (who sees what), staff.ts (requireStaff: the one gate), forms.ts
  supabase/              Supabase clients: server.ts (cookies, RLS), client.ts (browser), admin.ts (secret key)
  generated/prisma/      generated Prisma client (gitignored)
prisma/                  schema.prisma, migrations/ (incl. raw SQL rules), seed.ts
prisma.config.ts         Prisma CLI config (uses DIRECT_URL for migrations)
e2e/                     Playwright tests (phone 360x740 + desktop); e2e/support = fake Auth + Storage (in memory; logins with `twoFactor` take E2E_TOTP_CODE) + test DB (with SAMPLE public data: sample-public-data.ts)
proxy.ts                 session refresh + signed-out redirect for /admin
scripts/                 build helpers (copy-standalone-assets.mjs), create-admin.ts
  cron/                  scheduled jobs (GitHub Actions for now), plain Node .mjs (no TS, no Prisma): check-site.mjs (nightly), report-reminder.mjs (3rd + 10th), notify.mjs (Resend email); cron.test.ts
  backup/                weekly export (Dockerfile + export.sh: age-encrypted pg_dump + Storage files to an S3 bucket elsewhere), restore-test.sh (quarterly, local Docker only)
docs/RUNBOOK.md          production: first set-up, deploy, roll back, restore, emergency mode, compromised account, new admin, restore test log
render.yaml              Render Blueprint: one free web service (build runs db:deploy, autoDeployTrigger checksPass); secrets sync: false
.github/workflows/scheduled.yml  weekly export, nightly check, report reminder (secrets in GitHub Actions)
instrumentation.ts       onRequestError -> lib/error-report.ts; register() -> lib/compression-flush.ts (gzip keeps its dictionary across streamed pieces: about 10 KB less on a fresh Home visit)
test/                    test helpers and stubs
.github/workflows/ci.yml lint, typecheck, unit tests, build
PRODUCT.md               product/design context for the Impeccable skill
```

## How to run, test and seed

- Node 24+. Install: `npm install` (its postinstall runs `prisma generate`).
- Env: copy `.env.example` to `.env` and fill in. Never commit `.env`.
- Dev server: `npm run dev` (http://localhost:3000)
- Lint / format / typecheck: `npm run lint`, `npm run format`, `npm run typecheck`
- Unit tests (Vitest): `npm test`
- E2E tests (Playwright): `npm run test:e2e` builds with a fake Supabase Auth baked in (`scripts/build-e2e.ts`), then starts an in-memory Postgres (PGlite, all migrations), the fake Auth and the standalone server on port 3100 (`e2e/support/`). It never touches the real project. The e2e server uses one DB connection (`DATABASE_POOL_MAX=1`: PGlite's socket multiplexer can mix up concurrent queries), so code inside `withActor` must use its `tx`, never `getDb()`. Run `npm run build` again afterwards before `npm start`. The `perf` project (`e2e/performance.spec.ts`, Prompt 5.2) runs last and alone: a mid-range Android phone on slow 3G, measuring bytes and paint times for Home, Projects, a project page and Every Dollar. Home must stay under 200 KB transferred; the others have a 215 KB guard. On its own: `npx playwright test --project=perf --no-deps` (`PERF_LIST=1` lists every file). First time: `npx playwright install chromium`. Specs that add public data other specs count, or switch emergency mode on (`e2e/content-admin.spec.ts`, `reports.spec.ts`, `emergency-admin.spec.ts`, `promises-admin.spec.ts`, `events-submit.spec.ts`), run in the `*-writes` projects, after the rest and one file at a time (`workers: 1`) (`playwright.config.ts` WRITES).
- Production (Render): `render.yaml` + `docs/RUNBOOK.md`; before announcing it, `docs/LAUNCH-CHECKLIST.md` and the read-only `DOTENV_CONFIG_PATH=.env.production node scripts/preflight.mjs`. Never seed production. A new env var goes in `render.yaml` (secret = `sync: false`), `.env.example` and the runbook. Schedules are UTC. Public photos are uploaded with a year's cache (new upload = new path) and their signed links are reused for 45 min.
- Production build: `npm run build` (also copies `public/` and `.next/static/` into `.next/standalone/`), then `npm start` runs `node .next/standalone/server.js`, the same as Render.
- Database migrations: `npm run db:migrate` (dev), `npm run db:deploy` (production)
- Seed SAMPLE data: `npm run db:seed`
- Prisma is pinned to 7.x (`prisma-client` generator + `@prisma/adapter-pg`). Don't move to 8 without a deliberate upgrade.

## Public pages

- Every public page lives under `app/(site)/`, so it gets the header, menu, footer and emergency banner.
- Every content page sets `metadata = pageMetadata({ title, description, path })` (or returns it from `generateMetadata`) and ends with `<PageFoot path shareText sources contentUpdated />`: the sticky "Last updated" stamp plus Share on WhatsApp. `sources` names the database data the page shows (`lib/last-updated.ts`); `contentUpdated` is when the page's own words last changed (update it when you edit the copy).
- A page with its own preview picture adds `opengraph-image.tsx` and `twitter-image.tsx` that call `renderShareImage()`, and passes `ownImage: true` to `pageMetadata`, which leaves the image URLs for Next.js to fill in (inside the `(site)` group their paths get a hash suffix, so never write them by hand).
- The emergency banner, "Last updated" dates and public page data are cached for about a minute. Admin changes must call `revalidateTag("site-settings")` / `revalidateTag("last-updated")` / `revalidateTag("public-data")` (`PUBLIC_DATA_TAG`).
- Database `DATE` columns arrive as UTC midnight, which is the evening before in Dominica. Pass `dbDay(date)` (a "YYYY-MM-DD" string) to the date formatters and components, never the raw Date.
- Home money summary: campaign + restricted only, approved only, labelled as such; the Fund is never added in. The Fund's own figures sit on a separate line (FundLine, Fund paint) read in the same `getHomeMoney()` query: a second streamed read cost ~1 KB and the home page is at its weight budget.
- `/fund` (`app/(site)/fund/`): the Fund's page, wrapped in `data-brand="fund"`, words in `content/fund.mdx` (`<Todo>` for the Board, constitution, criteria, Raise a concern). Placeholder until the Fund's own site (Build Prompt 8.1). Fees count as spending; in-kind gifts are shown beside the totals, never in them.
- News post bodies are lib/rich-text.ts text, shown with `<RichText>` (no raw HTML ever). Their public photos come through `publicPhotoWhere()`. The WhatsApp buttons (home, footer) stream in `getWhatsAppChannelUrl()`.
- Every Dollar reads money only through `PUBLIC_LEDGER_SQL` in `lib/every-dollar.ts` (approved entries, consented donor names, businesses named, workers counted, roles not staff names, redacted receipts only). Extend that query, and its PGlite test, rather than reading transactions another way. The CSV (`/every-dollar/data.csv`) uses the same read. Chart colours are the `money-in` / `money-out` tokens (validated as a colour-blind-safe pair per brand).
- Written pages are MDX in `content/`, imported by their page (never routed). Frontmatter is checked by `lib/content.ts` / `lib/manifesto.ts` (bad YAML fails build and tests; quote values containing ": "). A plan's `last_updated` must equal its newest `changes` entry, so every change is recorded. Use `<Todo>` for missing detail and `<Confirm>` around unchecked facts.
- `notFound()` on a public page renders `app/(site)/not-found.tsx` inside the frame. With Cache Components a request-time `notFound()` may return HTTP 200 + noindex (documented Next behaviour).
- Emergency mode (Prompt 4.4): the switch and message are in site settings. On: the banner (with a link to /emergency) on every page, and `mainNav(true)` puts Emergency first in the menu (`SiteNav` streams it in). `/emergency` is a Route Handler, not a page: one hand-written HTML document (`lib/emergency-page.ts`, everything through `esc()`), no JavaScript, images or fonts, so it works with JS off and stays under 30 KB (`EMERGENCY_PAGE_BUDGET`, unit + e2e tested). It is public all year ("No emergency right now"), linked from the footer, and has its own "Last updated" (source `emergency`) and WhatsApp share link. Link to it with a plain `<a>` (`NavItem.plain`), never next/link. Its "Check on someone" form is a plain POST to /emergency (origin-checked, honeypot, rate limit per IP hash, 303 back to `?check=sent`).
- Village pages (Prompt 7.1): `/villages` and `/villages/<village>` (colihaut, dublanc, bioche; Dublanc's page includes Syndicate). Only that village's data: projects whose `villages` include it, approved events with that `village`, published posts tagged with it or about one of its projects, public photos of its projects. Promises come from the promise tracker (its own, plus the whole constituency's). Needs (quotes with a source; `confirm: true` until the village link is checked) and local groups are in `content/villages/<village>.mdx` frontmatter; businesses wait for the directory (7.6). "Last updated" comes from that village's own data (`getVillageLatestChange`), not the whole site's. In the main menu ("Villages", after Projects), and linked from the footer's village line and `/plan/villages`.
- News (Prompt 7.3): `/news` (published posts, newest first, 10 a page; `?village=` = tagged with it or about one of its projects, as on village pages; `?project=<slug>`; previews only, no photos or player) and `/news/<slug>` (the whole post, photos, video). Home, village and project pages link post titles to `/news/<slug>` and only *link* to a post's video (no player JS there). A video is a Facebook address (`updates.video_url`, DB check) shown by `FacebookVideo`: nothing loads from Facebook until "Play the video" (CSP `frame-src https://www.facebook.com`). The sign-up ("Get the news", in the `/news` static shell) works without JS; the field for the channel not chosen hides with CSS `:has()`. `/news/subscription` (noindex): `?token=…&do=confirm|stop` from the confirmation email (a button press, never the GET itself, does the change), and `?do=stop` with no token = stop by typing the address or number (the general stop link every news email must carry, `STOP_PATH`). A post slug can't be `subscription`.
- Events calendar (Prompt 7.4): `/events` has three views in the URL: `?view=list` (default: coming up, then the latest past), `view=month&month=YYYY-MM` (a Sunday-first grid whose event days link to the day-by-day list below; full width on phones) and `view=year&year=YYYY` (the year plan, month by month), plus `?village=` (an event with no village counts for every village) and `?type=`. Each approved event has its own page `/events/<slug>` (`eventPath`: share links, .ics, home, village pages): facts with an "Open in a map" link (a Google Maps search; no map loads on our pages), contact, calendar + WhatsApp while ahead; recap and public photos once past. `date_to_confirm` events show "March 2027, date to be confirmed" and no calendar button. `/events/submit` ("Submit your event", static shell, works without JS; honeypot, Turnstile, rate limit as contact) saves a hidden event with the sender's name and phone/email (private) and emails staff (`EMAIL_PROVIDER`). An event slug can't be `submit`.
- Get involved (Prompt 7.5): `/get-involved` (static hub: volunteer, donate, ideas, report a problem, WhatsApp; the menu's "Get involved / Donate" goes here), `/get-involved/volunteer` (skills, availability; `?project=<slug>` from a project page's "Volunteer for this project", read in the browser), `/get-involved/ideas` (the ideas box), `/get-involved/report` (Report a problem: kind, village, where, description, optional photo, optional private name + contact). All three forms are in the static shell (work without JS; the photo goes up with the form), with honeypot, Turnstile and a rate limit per form (as contact). `/issues` is the public Issues list (published reports only; tally, filters in the URL, `#issue-<number>` anchors, status icon + words with its public note, photo only once ticked); village pages show their own (`VillageIssues`, source `issues`). A report's photo is served by `/files/issues/<id>` (`?w=480|960`), which re-checks published + ticked; never link Storage. The footer has "Report a problem".
- Promise tracker (Prompt 7.2): `/plan/promises` (every promise, status tally, filters in the URL, history on tap; linked from `/plan`) and `/plan/promises/past` (past government promises). Village pages, `/plan/villages` and each plan page list their promises from the same cached read (`getPublicPromises()`). Statuses show with the project status plates (`PROMISE_STATUS_PLATES`, icon + text). Gaps the manifesto leaves open are `PROMISE_GAPS` in `lib/promises.ts`.
- Menu and footer paths are fixed in `lib/site.ts` (`/plan`, `/projects`, `/villages`, `/news`, `/every-dollar`, `/events`, `/about`, `/get-involved`, `/donate`, `/contact`, `/policies/*`, `/fund`). Build later pages at exactly these paths.

## Schema notes

- Tables (snake_case in Postgres, camelCase in Prisma): `users` (id = Supabase Auth id, `roles user_role[]`), `site_settings` (single row id=1: emergency mode + message), `projects`, `milestones`, `advocacy_actions`, `donors` (private), `transactions`, `reconciliations`, `reconciliation_drafts`, `consents`, `updates`, `events`, `documents` (Storage files), `audit_log`.
- Migrations: `*_init` is generated by Prisma (`prisma migrate diff --from-empty`); `*_money_rules` is hand-written SQL holding every rule: CHECKs, triggers, grants, RLS. Rules go in SQL, not only in Prisma. Ids are DB-generated (`gen_random_uuid()`).
- `transactions`: BEFORE INSERT forces `pending`, creator must be an active admin/treasurer; BEFORE UPDATE allows only pending -> approved (approver != creator, money role, `fund` needs `board_member`, `approved_at` = DB clock); DELETE/TRUNCATE blocked. Corrections: new row with `correction_of`, same bucket and direction, signed `amount_cents` (only corrections may be negative). `bucket = restricted` needs `project_id`. An entry for a project must be in that project's own books (`projects.bucket`), and a project's books can't change once money is recorded for it (`*_project_books` migration), so a project's money box is always one set of books. Non-XCD entries must satisfy amount ≈ original × `fx_rate`. In-kind is always `is_estimate`. `number` is a public running number.
- Bank checks (`*_money_admin` migration): the treasurer inserts a `reconciliation_drafts` row and the DB sets its book balance from `book_balance_cents(bucket, month_end(month))` (the SQL twin of `lib/ledger.ts`; the month must have ended). A second person checks it by inserting `reconciliations` with `draft_id`; the DB copies every figure from the draft and refuses an older draft or one whose books changed since. Both append-only. `difference_cents` = bank − book; non-zero needs an explanation. Fund: a board member checks.
- Receipts (`*_money_admin` migration): added only by admin/treasurer; one redacted copy per original (`redacted_from`), for the same entry. An entry can't be approved until every receipt has a copy made by someone other than the approver; approving the entry makes its copies public (trigger). A receipt added after approval is approved on its own by a second person. Receipts of approved entries can't be deleted or swapped.
- `documents`: bank statements never public; a receipt is public only as an approved redacted copy (`redacted_from` set). Project photos carry `photo_stage` (before/during/after), `caption`, and `shows_people`; a public photo of people needs `photo_consent_id` (an active `photo` consent).
- Files live in one PRIVATE Storage bucket (`SUPABASE_STORAGE_BUCKET`, default `documents`). The public reaches a file only via `/files/<id>`, which re-checks it is public (and its consent still stands) and redirects to a short-lived signed link. Never link Storage directly. Staff see private money files at `/admin/files/<id>` (money roles; streamed, no-store). Upload with `uploadFile()` in `lib/files.server.ts`, which sends a Blob: a raw Buffer body left the Next server text-decoded and corrupted. Every photo goes through `cleanImage()` first. Public photos are stored with `uploadPhoto()`, which also saves WebP copies at 480 and 960px beside the JPEG (`<name>-w480.webp`); `/files/<id>?w=480` serves a copy after the same checks (the original if there is none), and `removeFiles()` removes the copies too. Show public photos with `photoSources(id)` plus a `sizes`, never the bare `/files/<id>` (that is the full-size original, for the link).
- Monthly reports (`*_reports` migration): `documents` rows with `kind = report` plus `report_books` (an Every Dollar scope), `report_month` (1st of an ended month) and `report_format` (`full` / `summary`). Only an admin/treasurer (a board member for `fund`) may insert one, as themselves; the DB makes it public and stamps `approved_by`/`approved_at`. Never updated or deleted: a newer version is a new row, and Every Dollar shows the latest per month and layout. Uploaded report PDFs without these columns stay ordinary content files.
- `contact_messages` (`*_contact_messages` migration): private, closed to the browser. Needs a phone or an email; kept as sent (only `notified_at` may be set, once); deletable for a "forget me" request. Stores a rate-limit hash, never the IP. Admin reads them at `/admin/messages` (admin only).
- Streamed (Suspense) content needs JavaScript to appear. Anything that must work without JS (the contact form) goes in the page's static shell, not behind request data.
- Project page details (`*_project_details` migration): `project_partners` (organisations, always named), `volunteer_sessions` (counts and hours only, never names), `volunteer_thanks` (a name only through an active `name` consent; server-only), `project_problems` (resolved needs a resolution).
- Content rules (`*_content_admin` migration): projects, advocacy actions and events need an admin/editor actor; milestones, updates and non-money documents need admin/editor or the project's lead (a post's photos follow the post's project); site settings need an admin. No actor at all (seed, migrations) is allowed. A milestone's proof is a photo of the same project. `site_settings.whatsapp_url` must be https. `documents.update_id` = a news post's photos (photos only).
- Emergency (`*_emergency` migration): `emergency_items` (kind shelter / phone_number / road / supply; village null = all three; status open / limited / closed, null = not known; a phone number needs a number and has no status): admin or editor only (`content_editors_only`), server-only. `check_requests` are PRIVATE (admin and volunteers; closed to the browser): they arrive with no outcome and stay as sent; only `outcome` / `outcome_note` change, by an active admin or volunteer, whom the DB records as `checked_by` (its clock for `checked_at`); an outcome is never removed; only the admin deletes. The Relief project (slug `relief`, created from /admin/emergency) must be in the restricted books, and so must every entry for it (`transactions_relief_restricted`). The `volunteer` enum value has its own migration (a new enum value can't be used in the transaction that adds it).
- Events calendar (`*_events_calendar` migration): `events.date_to_confirm` (public), and private submission columns `submitted_by_name`, `submitted_contact`, `submitted_note`, `submitted_at`, `sender_hash` (never granted to the browser). A row with `submitted_at` is a public submission: inserted with NO actor, forced unapproved, not SAMPLE, no recap, stamped by the DB clock; staff can't create one; the submission columns never change afterwards (delete the event instead). On approval the DB records the acting user as `approved_by`. `documents.event_id` = an event's photos (photos only, no project or post; admin/editor, via `documents_content_scope`); `deleteEvent` removes them and their files.
- Get involved (`*_get_involved` migration): `volunteer_signups` (PRIVATE, admin only: name, phone or email, village, `skills volunteer_skill[]`, other skills, availability, note, optional project, `consent_text` + `consented_at` (DB clock); kept as given; only `contacted_at`/`contacted_by` set, once, by an active admin (DB records the actor); admin deletes). `ideas` (private, admin/editor: arrive `new` with no staff note or project; kept as sent; only status / staff_note / project_id change). `issues` (Report a problem: public `number`; kind road/water/light/drain/rubbish/other; village required; every insert arrives unpublished, `open`, no note, photo not public; `passed_on` and `closed` need a `status_note`; `published_at` and `status_changed_at` stamped by the DB; `photo_public` needs published + a `photo_path` (`issues/...` in the private bucket); a photo can be removed, never swapped; reporter name/contact, `sender_hash` and `reported_at` never change; a public report (sender_hash) is never SAMPLE). All three: server-only (RLS on, nothing granted to the browser), audited.
- Promises (`*_promises` migration; Prisma model `ManifestoPromise`): `promises` (plan_slug one of PLAN_SLUGS, `villages` empty = whole constituency, `syndicate` needs Dublanc, optional project; status not_started / working_on_it / advocating / done / changed, and changed needs a `reason`). Never deleted (mark it Changed). `promise_changes` is the public history: written only by a trigger on `promises` (after insert, and after any change to status, reason, title or detail), never changed. `past_promises` needs a `said_on` date (not in the future) and a source: `source_url` or a public non-money `source_document_id`. All admin or editor only, server-only. The migration itself adds the 21 promises of "Our four communities" (real, not SAMPLE, all Not started), so a fresh DB, PGlite and production all have them.
- News sign-ups (`*_news` migration; Prisma `Subscriber`): `subscribers` is PRIVATE (server-only, closed to the browser, admin-only page). One row per (channel, contact): email lower case, WhatsApp E.164. The consent is the row itself: `consent_text` (the exact words ticked) and `consented_at` (DB clock). Only `confirmed_at` and `stopped_at` change, once each, at the DB clock: email confirmed by its link, WhatsApp confirmed only by an admin (added to the broadcast list); stopped by its link, the stop page, or an admin. A stop is final: signing up again deletes the old row and makes a new one (also for a never-confirmed email). Only `token_hash` (SHA-256) is stored, never the link secret. The reply to a sign-up is the same whether or not the person was already on the list. Rate limit as contact (per-process HMAC of IP). Deletable by the admin ("forget me").
- Donor names: use SQL `donor_display_name(id)`, which returns the name only while a `name` consent is active, else "Anonymous donor".
- Audit: AFTER triggers on every table write `audit_log` (append-only). Actor comes from `app.user_id`, so do admin writes through `withActor(userId, tx => ...)` in `lib/db.ts`. A new table needs the audit trigger (a test fails otherwise).
- RLS is on for every table. Browser roles (`anon`, `authenticated`) can only read projects, milestones, advocacy actions, site settings, published updates and approved events (minus private columns). Everything else is server-only. New tables start closed.
- Rule tests: `prisma/rules.test.ts` applies all migrations to in-memory Postgres (PGlite, `test/pglite.ts`), no DB needed. Each PGlite file uses a lot of memory: a seventh one running in parallel crashed Vitest workers (exit 0x80000003), so add new SQL checks to an existing PGlite test file, not a new one. Ledger maths (`lib/ledger.ts`): fees reduce the bank balance, in-kind never touches it.
- Seed is SAMPLE-only and runs once per database (money can't be deleted). Reset a dev DB with `npx prisma migrate reset`, never production.

## Logins and roles

- Supabase Auth, email + password, **no public sign-up** (turn off "Allow new users to sign up" in the Supabase dashboard). The admin invites people from `/admin/users`; the first admin comes from `npm run admin:create -- email@example.com "Name"` (add `--link` to print a one-time link instead of emailing, for before SMTP/templates are set up).
- Supabase email templates must link to `{{ .SiteURL }}/admin/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/admin/set-password` (Invite) and the same with `type=recovery` (Reset password). Set the Site URL. Supabase's built-in email sender is heavily rate-limited, so set up custom SMTP before inviting the team.
- Roles live in `users.roles`. `lib/auth/roles.ts` holds the pure rules: which roles see which `/admin` section, and which need two-factor (admin, treasurer, reviewer, board_member). `lib/auth/staff.ts` `requireStaff(section)` is **the one gate**: every admin page, Server Action and Route Handler calls it. It redirects to sign-in, to `/admin/two-factor` (TOTP set-up or code entry, needs session `aal2`), or to `/admin?denied=<section>`.
- `proxy.ts` (only on `/admin/*`) refreshes the Supabase session cookies and bounces signed-out visitors. It is a fast first check, not the authorisation.
- Switching a login off sets `users.active = false` and bans it in Supabase Auth. Admins can't remove their own admin role or switch themselves off.
- Admin routes: `app/admin/(auth)/` (sign-in, forgot/set password, two-factor; no staff check) and `app/admin/(staff)/` (dashboard and sections, behind `requireStaff`).
- Content admin (Prompt 4.2): `projects/` (list, `new`, `[slug]`: milestones with tick-done + proof photo, advocacy actions, photos, posts, details), `content/` (`updates/`, `events/` (waiting queue first; an event's page shows who sent it in, privately, a one-step "Approve", the date-to-confirm tick and its photos), `documents/`), `settings/` (emergency mode + message, WhatsApp link), `audit/` (admin only, read only; filters live in the URL). Admin and editors change everything (`canManageContent`); a project lead only their own projects' milestones, photos and posts (`canEditProjectWork`); the database checks the same (`actor_may_edit_content()`). A photo with people goes public only with a recorded `photo` consent plus the "I have permission…" tick (`parsePhoto`; DB check too). Shared form pieces: `app/admin/(staff)/_components/` (form-bits: PhotoFields, ConsentFields, DeleteForm; photo-admin; action-helpers). An action that removes or swaps its own button redirects back with `?notice=` (`backWithNotice`, `<Notice>`) so its confirmation isn't lost. `/admin/files/<id>` serves money files to money roles and other files to whoever may edit their project.
- News sign-ups admin: `/admin/subscribers` (admin only): counts, every sign-up with the words agreed to, "I added them to the broadcast list" (WhatsApp), "They asked to stop", delete; `send-list.csv?channel=email|whatsapp` (confirmed, not stopped). Email sign-ups need email set up (`EMAIL_PROVIDER`) to get their confirmation link; without it they wait unconfirmed. The post form has a "Facebook video" field (`parseVideoUrl`).
- Get involved admin: `/admin/volunteers` (admin only: not yet contacted first, skills, project, the words agreed to, "We got in touch with them", delete), `/admin/ideas` (admin, editor: status, private note, the project it became, delete), `/admin/issues` (admin, editor: waiting first) and `/admin/issues/<number>` (who reported it, privately; the photo through `/admin/issues/<number>/photo`, staff only; tidy the words, status + public note, project link, publish, show the photo only with the "I have looked at the photo" tick; remove the photo for good; delete). The dashboard counts what is waiting in each. Moderating a report calls `contentChanged()` (public caches).
- Promises admin: `/admin/promises` (admin, editor): list, `new`, `[id]` (edit, with the full history and who made each change; staff names never leave the admin), `past/` (add, edit, delete past government promises). A promise's slug is fixed once added, so links to `#promise-<slug>` keep working.
- Emergency admin: `/admin/emergency` (admin, editor): items by kind and village, one-step status change, add / edit / delete, "Set up the Relief project". `/admin/checks` (admin, volunteer; volunteers need two-factor): waiting requests (and "not reached yet") first, record what was found; only the admin deletes. The dashboard counts waiting checks. Volunteers see nothing else.
- Reports (`app/admin/(staff)/reports/`): pick books and an ended month, preview either PDF (`reports/preview`: any reports role, nothing saved), then "Publish both reports" (`canPublishReport`). Figures come only from approved entries. The "Questions? Ask in person on ___ or WhatsApp ___" line is typed for each report and stays blank (`___`) if left empty.
- Money admin (`app/admin/(staff)/money/`): overview and approvals queue, `new` (entry form), `entries/[number]` (details, receipts, approve, "Correct this entry"), `entries/[number]/correct`, `receipts/[id]/redact` (draw boxes; the server burns them in), `reconcile`, `import` (+ `template.csv`). No edit or delete anywhere. Adding money, receipts and bank checks needs admin/treasurer (`canEnterMoney`); approving uses `canApproveEntry`. After a public money change call `updateTag(PUBLIC_DATA_TAG)` and `updateTag(LAST_UPDATED_TAG)`. Server Action bodies are capped at 12 MB (`next.config.ts`).

## Design context

Product and design context for the Impeccable skill: `PRODUCT.md` (users, purpose, brand commitments, open decisions). Visual system ("Portrait and record"): `DESIGN.md`; live specimen at `/design` in dev.
