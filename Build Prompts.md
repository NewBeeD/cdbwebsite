# Build Prompts: Danphil Daniel Website

Copy these prompts into Claude Code **one at a time, in order**. Start a fresh session (`/clear`) for each, or at least for each group. Every prompt is written to stand on its own. Each one points back to `Danphil Daniel Website Plan.md` (the plan) and to `CLAUDE.md` (written by Prompt 0.2).

After each prompt: try the result, then commit (`git add -A` and `git commit`) before moving on. That way any step can be undone.

---

## Assumptions these prompts make

Change these here before you start if you want something different. Then also change them in `CLAUDE.md` after Prompt 0.2.

| Topic | Choice |
|---|---|
| Framework | Next.js (App Router) with TypeScript |
| Styling | Tailwind CSS, with design tokens produced by the Impeccable design pass |
| Database | Supabase (PostgreSQL), with Prisma for the app's data access |
| Money safety | Enforced **inside the database** with triggers and permissions, not only by Prisma or the screens. (Prisma connects with an account that skips row-level security, so security rules alone aren't enough.) |
| Logins | Supabase Auth, with two-factor login required for money roles |
| Files (receipts, photos) | Supabase Storage. Receipts are private until approved and redacted. |
| Hosting | Render: a Web Service running Next.js as a Node server (`output: "standalone"`), set up with a `render.yaml` Blueprint. Use a **paid instance**, because the free one goes to sleep and the first visitor then waits about a minute. Render Cron Jobs handle the scheduled tasks. |
| Tests | Vitest (logic) and Playwright (pages on a phone-sized screen) |
| Analytics | Plausible or Umami (privacy-friendly) |
| Content | Sample data clearly marked **SAMPLE** until the real content is ready |
| Party colours | A neutral palette that can be swapped easily, until UWP permission is confirmed |

---

## Group 0: Set-up (do once)

### 0.1 Install the Impeccable design skill

Impeccable is not installed on this computer yet. Install it from its official source (github.com/pbakaus/impeccable) by following its README. Then restart Claude Code and type `/` to see its commands. The design prompts below say **"use the impeccable skill"** and describe what you want. Claude will choose the right Impeccable command for each step. Check the command list in the version you install, because the names can change between versions.

### 0.2 Project memory (`CLAUDE.md`)

```
Read "Danphil Daniel Website Plan.md" in full. Create a CLAUDE.md at the repo root that future sessions will load automatically. Keep it under 150 lines. Include:

1. What this project is (a transparency website for Danphil Daniel, UWP, Colihaut Constituency: Colihaut, Dublanc including Syndicate, and Bioche), and the slogan.
2. The tech choices from the "Assumptions" table in "Build Prompts.md".
3. The non-negotiable rules, stated as short imperatives:
   - Money entries are append-only. Corrections are new entries linked by correction_of. Never UPDATE or DELETE a transaction.
   - Nobody approves an entry they created. Fund-bucket entries need a Fund Board approver.
   - Every transaction has a bucket: campaign, fund, restricted.
   - Amounts are stored in EC$ cents (integers), plus original currency, amount and fx rate.
   - Progress bars are calculated from milestones and never typed in by hand. Advocating projects show an action count instead of a bar.
   - Donor names are shown only with consent. Individual workers are never named without consent. Receipts are redacted before they go public.
   - Never store canvass or voter data.
   - Mobile first, light pages, elder-friendly (big-text option, high contrast), a WhatsApp share button on content pages, a "last updated" date on every page.
   - Keep the campaign and the Fund separate in data and in branding.
4. The folder layout (fill this in as it is created).
5. How to run, test and seed the project (fill this in as it is created).
6. "Sample data is labelled SAMPLE. Never invent real facts about Danphil, donors or projects."

Don't write any app code in this step.
```

---

## Group 1: Design (with Impeccable)

### 1.1 Design context

```
Use the impeccable skill to set up this project's design context (its "teach" or context-gathering step). Take the answers from "Danphil Daniel Website Plan.md" and CLAUDE.md. Ask me only about things those files don't answer. Context to give it:

- Audience: people in three rural Dominican villages (Colihaut, Dublanc + Syndicate, Bioche), including elders and youths, mostly on cheap Android phones, opening links from WhatsApp, often on weak mobile data. A second audience is the diaspora (US, UK, Canada) on better devices, who may donate.
- Personality: "Less talk. More service." Practical, honest, warm, local, grounded. Not slick, not corporate, not a typical political poster. It should feel like a community noticeboard done really well, with trustworthy, ledger-like precision on the money pages.
- Two identities: (a) Danphil's political site and (b) the Constituency Development Fund, which must look clearly separate and independent (its own name, mark and palette) while sharing the same underlying components.
- Party colours: not confirmed yet. Design with a neutral palette whose brand colours can be swapped in through tokens.
- Constraints: WCAG AA contrast at minimum, a "big text" toggle, touch targets of at least 44px, readable at 320px wide, very small page weight (system fonts or one small variable font at most), no autoplay video, few images and all compressed.
- A light touch of Kwéyòl in headings and greetings, never in place of clear English.
- Avoid: generic AI-template looks, purple gradients, stock-photo heroes, glassmorphism, and anything that looks like a fintech app.

Save the design context file wherever the skill puts it, and add a one-line pointer to it in CLAUDE.md.
```

### 1.2 Design system and tokens

```
Use the impeccable skill to create the design system for this site, based on the design context from the previous step. Deliver:

1. Design tokens as CSS variables plus a Tailwind theme: colour (with light and dark where it makes sense; the political and Fund themes swap through a data-brand attribute), a type scale (with a big-text mode that scales the whole scale up), spacing, radius, shadows, and motion (respect prefers-reduced-motion).
2. Base components in /components/ui: Button, Link, Card, Badge (one per project status: Idea, Planning, Seeking funds, In progress, Completed, On hold, Advocating, each with an icon and a text label so it never relies on colour alone), ProgressBar (with an accessible "why it's at this number" explanation that works on tap, not only hover), MoneyAmount (EC$ with an optional US$ line, tabular numbers), Table (stacks into cards on phones), Tabs, Filter chips, Banner (including the emergency style), Breadcrumbs, EmptyState, DateStamp ("Last updated ..."), ShareOnWhatsApp, BigTextToggle.
3. A /design page (blocked in production) that shows every token and component in both brands and in big-text mode.

No real content yet. Use SAMPLE text. Check contrast for every text and background pair and list the results.
```

> Prompts 1.1 and 1.2 can be done before Group 2 or after it. If the Next.js app doesn't exist yet when you run 1.2, run 2.1 first.

---

## Group 2: Foundations

### 2.1 Scaffold

```
Following CLAUDE.md, set up the Next.js (App Router, TypeScript, strict) project in this repo. It will be hosted on Render as a Node Web Service, so set `output: "standalone"` in next.config, don't use any Vercel-only features (Vercel cron, Edge Config, Vercel Blob or KV), make sure next/image works on a Node server (install sharp), and add a /api/health route for Render's health check. Include Tailwind, ESLint, Prettier, Vitest and Playwright (set up for a 360x740 phone and a desktop viewport), Prisma, and the Supabase JS client. Add .env.example listing every variable, with no secrets. Add npm scripts: dev, build, lint, test, test:e2e, db:migrate, db:seed. Add a basic GitHub Actions workflow that runs lint, typecheck and tests. Update the "How to run" section of CLAUDE.md. Finish when `npm run build` and `npm test` pass on the empty app.
```

### 2.2 Database schema and money safety

```
Read the "Main data pieces" section of the plan and the rules in CLAUDE.md. Build the Prisma schema and migrations for Phase 1: projects, milestones, advocacy_actions, transactions, reconciliations, donors, consents, updates, events, documents, users (with roles: admin, treasurer, editor, project_lead, reviewer, board_member), and audit_log. Also a site_settings table (emergency mode on/off, emergency message).

Requirements:
- Money as integer EC$ cents. Keep original_currency, original_amount and fx_rate. Add a fees field.
- bucket enum: campaign, fund, restricted. restricted_project_id is required when bucket = restricted.
- transactions.status: pending, approved. created_by, approved_by, approved_at. correction_of points to another transaction.
- In raw SQL migrations (not only Prisma), enforce:
  - A trigger that blocks UPDATE and DELETE on transactions, except a single pending -> approved change that only sets approved_by and approved_at.
  - A check (through a trigger) that approved_by <> created_by, and that fund-bucket entries are approved by a user with the board_member role.
  - Append-only audit_log (no UPDATE or DELETE), written by triggers on every table that changes.
  - Row-level security for any table the browser can reach through Supabase directly.
- Write SQL-level tests (or Vitest tests against a local Supabase) proving each rule: updating an approved transaction fails, deleting fails, self-approval fails, fund approval by a non-board user fails, and a correction entry works.
- Write a seed script with clearly SAMPLE data: the Bioche basketball court with the milestones listed in the plan, a "Set up the Constituency Development Fund" project, a fishers' gas station project, one Advocating project (Syndicate electricity) with 3 actions, about 15 transactions across the buckets, including one in US$ and one correction, 2 reconciled months, and 3 upcoming events.

Document the schema briefly in CLAUDE.md.
```

### 2.3 Logins, roles and the admin shell

```
Add Supabase Auth with email logins (no public sign-up; the admin invites users). Require two-factor login (TOTP) for admin, treasurer, reviewer and board_member. Create role checks as one server-side helper used everywhere. Build the /admin shell: a sign-in page, a dashboard listing pending approvals, links to each admin section, and the user's role shown. Users only see the menu items for their role. Add an Admin page to invite users and assign roles (admin only). Add Playwright tests: a signed-out visitor is redirected, an editor can't reach money pages, and a treasurer without two-factor is sent to the two-factor setup page.
```

### 2.4 Public layout and shared features

```
Using the design system components, build the public site layout:
- Header with the site name and slogan, a phone-friendly menu (Home, The Plan, Projects, Every Dollar, Events, About, Get involved/Donate, Contact), and the big-text toggle (saved in localStorage, wrapped in try/catch).
- Footer with contact links, the WhatsApp channel link (from env/settings), the policy pages, and "This site is run by ... / The Constituency Development Fund is separate: [link]".
- A site-wide emergency banner that shows when site_settings.emergency_mode is on.
- A DateStamp "Last updated" on every page, taken from the latest change to that page's data.
- A WhatsApp share button and Open Graph/Twitter meta tags with a generated share image (Next.js OG image) for every content page.
- Kwéyòl touch: a short greeting on the home page and section subtitles where it fits, always with English.
- Lighthouse on a mobile profile: performance at least 90, accessibility 100. Report the scores.
```

---

## Group 3: Phase 1 public pages

### 3.1 Home page

```
Build the Home page from section 1 of the plan: a hero (a community photo placeholder, the slogan, the "Still serving Colihaut, Dublanc (including Syndicate) and Bioche." line), 3–4 live project cards with milestone progress bars, the money summary (Raised | Spent | Balance across public buckets, plus a "See every dollar" button), the next event with an "Add to calendar" (.ics) link, the latest update, the Get involved / Donate / Join WhatsApp buttons, and the "Why this website exists" note. All data comes from the database. Use the impeccable skill to review the layout once it's built (critique it, then apply the fixes you agree with). Test that it reads well at 320px.
```

### 3.2 About and Manifesto

```
Build About (section 2 of the plan) and The Plan / Manifesto (section 3).
- Store manifesto content as MDX files in /content/manifesto, one per plan (the seven listed), each with frontmatter: title, summary, villages, last_updated, and a change history list. Use SAMPLE text that follows the plan's structure (the problem, what's proposed, who benefits, how it's paid for, "what I can do now" vs "what needs government"). Don't invent policy details. Leave clearly marked TODO placeholders instead.
- /plan: seven tiles. /plan/[slug]: the detail page with a "Linked projects" list pulled from the database.
- /plan/villages: promises grouped by village, exactly as listed in the plan (Syndicate items always labelled as Syndicate commitments).
- A download link for the manifesto PDF and the brochure PDF (served from /public/docs; use placeholder files for now).
- A "Last updated" date and a visible change history on each plan page.
- About: SAMPLE bio sections following the plan. Mark every factual claim TODO-CONFIRM so Danphil checks it.
```

### 3.3 Projects tracker

```
Build the Projects tracker from section 4 of the plan.
- /projects: cards with the name, village, plan, status badge, the milestone progress bar (or "N actions taken, last DATE" for Advocating), and a money bar (raised of budget). Filters for village, plan and status, kept in the URL so they can be shared.
- /projects/[slug]: the what and why, who benefits, the milestones checklist, the money box (budget, raised, spent, balance, and a link to the filtered Every Dollar list), the timeline, partners, the photo gallery (before / during / after, with dates), the updates log, volunteers, the problems and delays section, the advocacy action log, and Donate / Volunteer buttons.
- Put the progress logic in /lib/progress.ts: weighted milestones if weights exist, otherwise an equal share each. Return the percentage and a human explanation ("3 of 5 milestones done: Fencing ✓, ..."). Unit test it thoroughly (no milestones, all done, weights, rounding).
- Projects on hold must show their reason.
```

### 3.4 Every Dollar (money page)

```
Build the Every Dollar page from section 5 of the plan. Use the dataviz skill for the charts.
- Summary: total raised, spent and balance, with tabs or a selector per bucket (campaign, fund, restricted). Never add the buckets together without labelling the total clearly.
- A monthly in/out chart, a spending breakdown by project and by category, and the admin share as a percentage.
- Money IN: a list (date, amount EC$ with the original currency where it differs, project, type, donor name or "Anonymous donor"), plus local vs diaspora totals and in-kind gifts labelled "estimated value".
- Money OUT: a list (date, amount, purpose, payee business or "Labour: N workers, N days", project, a receipt thumbnail that opens the redacted image, and the approvers' roles).
- Corrections show as linked entries ("Corrects entry #123"). Nothing is hidden.
- A "Reconciled ✅" mark per month per bucket, taken from the reconciliations table.
- A CSV download of the public data (no private fields).
- The "How to read this page" box in simple words, and a "Question about a transaction?" link to /contact?ref=<id>.
- Only approved transactions are public. Check this with a test.
```

### 3.5 Events (simple list), Contact, Donate, Policies

```
Build:
- /events: a simple list of upcoming events (date, time, place, village, who it's for, free or not, contact), each with an .ics "Add to my calendar" link and a WhatsApp share button. Plus a past events section with recaps.
- /contact: a form (name, phone/WhatsApp, email optional, village, message, optional transaction ref) stored in the database and emailed to the admin. Spam protection (a honeypot plus a rate limit; Turnstile if it's free and light). Show "We aim to reply within 3 days."
- /donate: choose campaign or a specific project (Fund donations come later). Show bank transfer instructions and "cash with a receipt" instructions now. Put online payments behind a feature flag with a provider interface, because the payment provider isn't chosen yet. Explain the donation policy in one paragraph with a link to it.
- Policy pages as MDX: privacy, donation policy (with the EC$___ blanks left visible as TODO), transparency promise, terms of use, accessibility statement.
```

---

## Group 4: Phase 1 admin

### 4.1 Money entry and approval

```
Build the admin money section.
- An entry form for in and out: bucket, project (required for restricted), date, amount and currency (EC$ shown automatically if foreign), fees, category, donor (pick or create; show-name consent checkbox with date), in-kind flag, payee (business, or a "workers" count and days), and receipt upload.
- Receipt pipeline: on upload, strip EXIF/location data, store the original in a PRIVATE bucket, and require a redaction step (a simple tool to draw black boxes over the image, saved as a new redacted image in the public bucket) before the entry can be approved. The original is never public.
- Approvals queue: a reviewer or board member sees pending entries and can approve them, but never their own (the button is hidden AND the database refuses).
- Correction flow: "Correct this entry" creates a new linked entry. There is no edit button anywhere.
- Reconciliation: per bucket and month, enter the bank statement balance, upload the statement (private), see the difference, add an explanation, and mark it checked (needs a second person).
- A spreadsheet-import fallback: import a CSV of past transactions as pending entries, with a preview and validation errors shown per row.
Add Playwright tests for the full flow: create, try to self-approve (fails), approve as someone else, correct it, and check that the public page shows both entries.
```

### 4.2 Content admin

```
Build admin screens for: projects, milestones (tick done with a date and a proof photo), advocacy actions, updates/posts (simple rich text with photos), events, documents (PDF uploads), and site settings (the emergency mode switch and message, the WhatsApp link). Project leads can only edit their own projects' milestones and updates. Before anything with photos of people is published, show a consent check ("I have permission from everyone shown / a parent for any child"). Add an audit log viewer (admin only, read only, filter by user, table and date).
```

### 4.3 Reports

```
Build the monthly report generator: pick a bucket and month, then produce (a) a full PDF report (summary, chart, all in and out entries, reconciliation status, project progress) and (b) the ONE-PAGE printable summary for village notice boards (large type, high contrast, money in, money out, balance, each project's status in one line, and a "Questions? Ask in person on ___ or WhatsApp ___" line). Save generated reports to documents and list them on the Every Dollar page.
```

### 4.4 Emergency mode

```
Build hurricane and emergency mode from the plan. When it's switched on in settings: a banner on every page, and /emergency becomes the first menu item. /emergency is a text-only, very light page (aim for under 30KB in total) with shelters by village, emergency numbers, road status and supply points, all editable in the admin. Add a "Check on someone" form that saves to a private list visible only to the admin and volunteers (never public). Relief donations use the restricted bucket with a "Relief" project. Test that /emergency loads with JavaScript turned off.
```

---

## Group 5: Quality pass (before launch)

### 5.1 Impeccable design audit and polish

```
Use the impeccable skill to audit the whole public site (Home, Plan, Projects list and detail, Every Dollar, Events, Donate, Contact, Emergency) and the admin money screens. Check accessibility, phone layout, typography, colour and contrast, consistency with the design system, empty and error states, and anti-patterns. List the findings by severity, then fix them. After that, run Impeccable's polish step on the Home, Projects and Every Dollar pages. Re-test in big-text mode and at 320px.
```

### 5.2 Performance on weak data

```
Test the site the way people in the villages will use it: Playwright with a mid-range Android profile and a slow 3G network. Measure page weight and the time to show content for Home, Projects, a project page, and Every Dollar. Targets: under 200KB transferred for the first view of Home (not counting lazy-loaded images), with images in AVIF/WebP and correctly sized. Fix whatever misses the targets, and report before and after.
```

### 5.3 Security review

```
Run the security-review skill on the whole codebase. Then check specifically: every admin route and server action checks the role on the server; the database triggers can't be bypassed through any API route; private storage buckets (original receipts, bank statements, "check on someone") can't be reached publicly; there are rate limits and spam protection on public forms; there are no secrets in the client bundle; uploads are limited by type and size; and there are security headers (CSP and others). Fix the findings and list what was checked.
```

---

## Group 6: Launch

### 6.1 Deploy

```
Prepare production on Render: a render.yaml Blueprint with the Next.js Web Service (a paid instance so it never sleeps; build command, start command `node .next/standalone/server.js` with static and public assets copied in, health check path /api/health, auto-deploy from main only after CI passes) and environment variables (secrets marked sync: false, never committed). Add Render Cron Jobs for: the weekly database export to separate storage, a nightly check that the emergency page and health route respond, and a reminder for the monthly report. Set long cache headers on static assets and images so repeat visits on mobile data stay light. Also: a Supabase production project (run migrations, NO seed data; create the first admin user by script), a custom domain on Render with HTTPS (placeholder until it's bought), Supabase's daily backups, a documented quarterly restore test, Plausible or Umami analytics, and error monitoring. Write docs/RUNBOOK.md covering how to deploy, roll back, restore a backup, turn on emergency mode, rotate a compromised account, and add a new admin user. Don't deploy anything without asking me first.
```

### 6.2 Soft-launch checklist

```
Make docs/LAUNCH-CHECKLIST.md from the plan's "Launch plan", "Things to check before you go live" and "Decisions still open" sections. Add a technical pre-flight section: every SAMPLE item removed or replaced, every TODO-CONFIRM resolved, WhatsApp link previews checked on a real phone, every public receipt redacted, consent recorded for every photo, the Every Dollar totals matching the bank statements, and the policy blanks (EC$___) filled in. Search the codebase and content for SAMPLE, TODO and ___ and list every remaining hit.
```

---

## Group 7: Phase 2 (next 2–3 months)

Run these after launch, one at a time, with the same habits: test, then commit.

```
7.1 Build the Village pages (section 9 of the plan): one page each for Colihaut, Dublanc + Syndicate, and Bioche, each showing only that village's projects, promises, events and updates, plus its needs, local groups and local businesses.
```
```
7.2 Build the Promise tracker (section 6): a promises table linked to plans, villages and projects, with the statuses Not started / Working on it / Advocating / Done / Changed (a reason is required for Changed, and the history is kept). The optional "past government promises" record only accepts an entry that has a source URL or document and a date.
```
```
7.3 Build News and updates (section 8): a list with village and project tags, embedded Facebook videos (load them only when tapped, to save data), and email/WhatsApp sign-up with consent stored.
```
```
7.4 Upgrade Events to the full calendar (section 7): month and list views, filters by village and type, a "Submit your event" form for councils, clubs and churches going into a moderation queue, and a yearly plan view.
```
```
7.5 Build Get involved (section 11): volunteer sign-up with skills (private list), an ideas box, and Report a problem (photo with location data stripped, village, description; a public Issues list with statuses after moderation; never show the reporter's name or phone).
```
```
7.6 Build the Small business directory (section 10) with a "Get your business listed" form, a moderation queue and a recorded consent for each listing.
```
```
7.7 Use the impeccable skill to audit and polish every page added in Group 7, so it matches the rest of the site.
```

---

## Group 8: Phase 3 (once the Fund is legally set up)

```
8.1 Split the Fund out into its own site, following the plan's "two hats" section: a separate Next.js app (or a monorepo package) and its own Supabase project, domain and accounts owned by the Fund. Move the fund-bucket data with a verified migration (totals must match before and after), and leave read-only links on the political site. Use the Fund brand theme from the design system. Use the impeccable skill to make sure the Fund site clearly reads as independent of the political site.
```
```
8.2 Build the Fund section (section 13): what the Fund is and how it's independent, the constitution PDF, the Board (with the diaspora seats), meeting minutes, how projects are chosen, grant applications and their results, the conflict-of-interest register, the annual report, and its own Every Dollar page (reuse the components).
```
```
8.3 Build "Raise a concern": an anonymous option, routed to the Board chair or an independent person and NOT to Danphil's account (enforced by roles and tested), with a published yearly count of concerns and outcomes.
```
```
8.4 Build the Diaspora page and "Adopt a project" (section 12), plus international online donations through the chosen payment provider (turn on the feature flag from 3.5).
```
```
8.5 STOP: the investment option needs legal advice first. Only build it once a lawyer has approved the design in writing.
```
