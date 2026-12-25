# Launch checklist

Tick each box before the public launch. Made from the plan's "Launch plan", "Things to check
before you go live" and "Decisions still open" (`Danphil Daniel Website Plan.md`), plus a
technical pre-flight. Section 6 lists every placeholder still in the code and content, as of
24 Dec 2026.

The site is already live at `https://danphil-site.onrender.com` with an empty production
database. "Launch" here means telling the public about it.

---

## 1. Decisions still open

Most placeholders in section 6 wait on one of these.

- [ ] The title Danphil uses now that the election is over (the plan's decision box). Sets the
      wording on Home, About and the link previews.
- [ ] UWP permission for the name, logo and colours. Until then the site keeps its neutral
      palette (`DESIGN.md`; colours are tokens, so swapping is one change).
- [ ] The Fund's name, legal form (non-profit company or society) and domain.
- [ ] Who sits on the Fund Board, and who approves Fund expenses (they need `board_member`
      logins).
- [ ] The payment provider(s) for local and diaspora gifts. Until then online giving stays off
      (`FEATURE_ONLINE_PAYMENTS=false`); bank transfer and cash with receipt remain.
- [ ] The donation policy numbers: the **anonymous limit** and the **review limit** (both
      `EC$___` in `content/policies/donations.mdx`).
- [ ] The Treasurer and the Reviewer for campaign money (two different people: nobody approves
      their own entry).
- [ ] Who builds and maintains the site (volunteer, paid developer or both).
- [ ] The yearly running budget, at least: Supabase Pro (~US$25/month), a paid Render
      instance (~US$7/month and up), the domain (~US$15/year), analytics if paid.

## 2. Things to check before you go live (legal and privacy)

- [ ] **Online payments:** which providers work in Dominica for receiving money, and which take
      diaspora cards. Keep the **bank transfer** and **cash with receipt** options either way, and
      post cash gifts the same way as any other.
- [ ] **Political donation rules:** a lawyer confirms whether Dominica has rules on political
      donations or disclosure. Write them into the donations policy.
- [ ] **The Fund's legal set-up:** registered (e.g. as a non-profit) **before** any Fund money is
      asked for publicly. The `/fund` page isn't built yet (Phase 3); until the Fund is
      registered it may only explain, never ask for money.
- [ ] **The investment idea:** legal advice before it appears anywhere on the site. Taking
      community money for a return can count as offering investments.
- [ ] **Privacy:**
  - [ ] No canvass or voter data anywhere on the site or in its database. Keep it fully separate.
  - [ ] A recorded `name` consent for every donor whose name is shown (otherwise the site says
        "Anonymous donor" by itself).
  - [ ] A recorded `photo` consent for every photo of people, and a **parent's** consent for
        children.
- [ ] **Party permission** for the UWP name and logo (see section 1).
- [ ] A lawyer has read the terms, privacy and donations policies (their "To do" boxes, section 6).

## 3. Technical pre-flight

Run the database checks with (read-only; changes nothing):

```sh
DOTENV_CONFIG_PATH=.env.production node scripts/preflight.mjs
```

It prints "ok" or "CHECK" for each line. On 24 Dec 2026 everything passed except: no bank
check recorded yet, one admin only, no WhatsApp link yet.

**Content and data**
- [ ] Every **SAMPLE** item removed or replaced. The production database has none (pre-flight),
      but the written pages still do: the five policy pages are `sample: true` (section 6.1).
      Never tick "This is SAMPLE content" for real items in the admin.
- [ ] Every **TODO-CONFIRM** resolved (section 6.2): bank account details, the Kwéyòl phrases.
- [ ] Every **TODO** box on a public page resolved, or knowingly left as "to do" (section 6.1).
- [ ] The **policy blanks** (`EC$___`) filled in (section 6.3).
- [ ] The draft manifesto: when the final version is agreed, update the words in
      `content/manifesto/` and remove `draft: true` from each file, from `about.mdx` and from
      `plan-overview.mdx` (that removes the "draft" notice).
- [ ] The real manifesto and brochure PDFs replace the placeholders in `public/docs/` (same
      file names), and "placeholder" is removed from their labels in `lib/site.ts`.
- [ ] The home page photo of Danphil set (`components/home/HomeHero.tsx`), with consent from
      everyone in it.
- [ ] Projects, milestones and budgets entered in the admin; at least one news post.

**Money**
- [ ] Every money entry so far entered and **approved by a second person** (pre-flight: none
      waiting).
- [ ] **The Every Dollar totals match the bank statements**: for each set of books, the treasurer
      does a bank check (`/admin/money/reconcile`) for the last ended month, and a second person
      checks it. Any difference has a written explanation (pre-flight checks both).
- [ ] **Every public receipt redacted**: open each one on Every Dollar and look. No account
      numbers, ID numbers, personal phones or home addresses (the database already refuses an
      unredacted public receipt; this is the human check of the blurring).
- [ ] The bank details on `/donate` (section 6.2) are the real, separate accounts per set of
      books, checked by the treasurer.
- [ ] The first monthly report published (`/admin/reports`) and the one-page sheet printed for the
      notice boards.

**People and consent**
- [ ] **Consent recorded for every photo** of people (pre-flight checks the public ones), and a
      parent's for children.
- [ ] A second admin added (pre-flight), so either can reset the other's two-factor.
- [ ] Every team member has their own login with the fewest roles needed, and two-factor set up.

**Sharing and phones**
- [ ] **WhatsApp link previews checked on a real phone**: paste the home page, a project, Every
      Dollar and a plan page into a WhatsApp chat. Each shows a picture, title and description.
- [ ] The WhatsApp channel link set (`/admin/settings`, or `NEXT_PUBLIC_WHATSAPP_CHANNEL_URL`),
      and the Facebook page (`NEXT_PUBLIC_FACEBOOK_URL`) if there is one.
- [ ] The site tried on a cheap Android phone on mobile data: Home, Projects, Every Dollar,
      Donate, `/emergency`. With the big-text button on, too.
- [ ] `/emergency` lists each village's shelters and phone numbers (`/admin/emergency`).

**Running it**
- [ ] The weekly export set up and one restore test done (`docs/RUNBOOK.md` 1.3, 1.4a, 10).
- [ ] Supabase on **Pro** (daily backups, never pauses).
- [ ] Render on a **paid** instance, so the site never sleeps (`docs/RUNBOOK.md` 11).
- [ ] The domain bought and connected; `NEXT_PUBLIC_SITE_URL`, Supabase's Site URL and the
      `SITE_URL` GitHub secret changed to it (`docs/RUNBOOK.md` 1.7).
- [ ] Emails sent from the site's own domain (Resend with the domain verified; Supabase SMTP
      moved off Gmail).
- [ ] Analytics chosen and set up, and named in the privacy policy (`docs/RUNBOOK.md` 1.8).
- [ ] Spam protection (Turnstile) on the contact form if spam starts.
- [ ] The privacy policy names the services that handle data: Render (hosting), Supabase
      (database, logins, files), Resend and Gmail (email), GitHub (scheduled jobs), the backup
      provider, and the analytics service.

## 4. Launch plan

1. [ ] **Soft launch (1–2 weeks):** share the link privately with 10–20 trusted people: elders,
       youths, a fisher, a farmer and someone in the diaspora. They use it **on their own phones,
       on mobile data**. Write down what confuses them and fix it.
2. [ ] **Check the basics again:** WhatsApp previews look right, the money page adds up, every
       receipt is blurred where needed, every photo has consent. Run the pre-flight (section 3).
3. [ ] **Public launch tied to something real**, e.g. the Bioche court floor day of service:
       "Come help, then see it on the site tonight."
4. [ ] **Share widely:** the WhatsApp channel, the Facebook page, village councils, cooperatives,
       clubs and diaspora groups.
5. [ ] **The first month:** post an update **every week**, without fail, and the money every
       month. People will check whether it really gets updated.

---

## 5. How to search again

To refresh section 6 (from the project folder):

```sh
grep -rIn -E 'TODO|SAMPLE|___|draft: true' content app components lib public render.yaml \
  --exclude='*.test.ts' --exclude-dir=generated
```

## 6. Every remaining placeholder (24 Dec 2026)

### 6.1 Visitors can see these (fix before launch)

**Written pages: the "draft" notice** (remove `draft: true` once the words are final)
- `content/about.mdx:4`
- `content/plan-overview.mdx:4`
- `content/manifesto/*.mdx:5`: all eight plans (care-for-elders, community-life,
  constituency-development-fund, fishing-and-farming, quarry-partnership,
  roads-water-and-power, tourism, youth-and-sport)

**Written pages: SAMPLE wording** (`sample: true`; replace with the agreed policy text)
- `content/policies/accessibility.mdx:4`
- `content/policies/donations.mdx:4`
- `content/policies/privacy.mdx:4`
- `content/policies/terms.mdx:4`
- `content/policies/transparency.mdx:4`

**"To do" boxes on the plan pages** (each plan has four; the draft manifesto doesn't say yet)

| File | Who benefits | How it's paid for | What I can do now | What needs government |
|---|---|---|---|---|
| `content/manifesto/care-for-elders.mdx` | 34 | 38 | 44 | 50 |
| `content/manifesto/community-life.mdx` | 36 | 40 | 46 | 52 |
| `content/manifesto/fishing-and-farming.mdx` | 49 | 53 | 59 | 65 |
| `content/manifesto/quarry-partnership.mdx` | 36 | 40 | 46 | 52 |
| `content/manifesto/roads-water-and-power.mdx` | 41 | 45 | 51 | 57 |
| `content/manifesto/tourism.mdx` | 28 | 32 | 38 | 44 |
| `content/manifesto/youth-and-sport.mdx` | 36 | 40 | 46 | 52 |

`content/manifesto/constituency-development-fund.mdx` has three: lines 29, 39, 45.

**Other "To do" boxes**
- `content/plan-overview.mdx:50`: check the pillar names against the party's official version.
- `content/policies/accessibility.mdx:25`: list known problems after the accessibility check, with
  a date to fix each.
- `content/policies/donations.mdx:14`: a lawyer on Dominica's political donation rules.
- `content/policies/donations.mdx:24`: fill in the two limits (see 6.3).
- `content/policies/donations.mdx:34`: the full list of who we refuse gifts from.
- `content/policies/privacy.mdx:28`: how long donor records are kept.
- `content/policies/privacy.mdx:43`: name the analytics service; confirm no cookies.
- `content/policies/privacy.mdx:56`: name the service companies (now known: see section 3,
  "Running it").
- `content/policies/terms.mdx:16`: a lawyer checks the terms (who is responsible, which law).
- `content/policies/transparency.mdx:20`: report downloads, and who does the yearly independent
  review.

**Placeholders in the code that show on pages**
- `lib/site.ts:94`: the manifesto and brochure downloads are placeholder PDFs
  (`public/docs/manifesto.pdf`, `public/docs/brochure.pdf`), labelled "PDF, placeholder".
- `components/home/HomeHero.tsx:16`: no home page photo yet (`PORTRAIT = null`).

### 6.2 TODO-CONFIRM (facts to check)

- `lib/donate.ts:69`: the real bank account details for the campaign and project-gift books
  (both `null` now, so `/donate` shows "to do" instead of an account number). From the
  treasurer.
- `lib/kweyol.ts:4`: every Kwéyòl phrase checked for spelling and usage by a speaker from the
  constituency.
- `render.yaml:18`: the free instance (move to paid before launch).
- `render.yaml:35`: the custom domain (not bought yet).

### 6.3 Blanks (`___`)

- `content/policies/donations.mdx:21`: "Anonymous gifts are accepted up to EC$\_\_\_."
- `content/policies/donations.mdx:22`: "Any single gift over EC$\_\_\_ is reviewed by the second
  approver."
- Monthly report sheets: the "Questions? Ask in person on \_\_\_ or WhatsApp \_\_\_" line stays
  blank unless typed in when publishing each report (`lib/reports.ts:57`, `lib/reports.ts:59`,
  `lib/report-pdf.ts:558`). Type them in every time.

### 6.4 Expected: these stay (not visible as placeholders)

- **The SAMPLE machinery**: code that labels anything marked SAMPLE, so test data can never pass
  for real: `components/money/EveryDollar.tsx:145`, `components/projects/Tracker.tsx:92`,
  `components/content/SampleNotice.tsx`, `components/ui/Badge.tsx:80`, `app/globals.css:303`,
  `lib/emergency-page.ts:106`, `lib/every-dollar.ts:715`, `lib/report-pdf.ts:294,503,536,669`,
  `lib/reports.ts:227`, `lib/content.ts:33`, `lib/manifesto.ts:51`,
  `app/admin/(staff)/money/entries/[number]/page.tsx:109`, the "This is SAMPLE content"
  ticks in the admin forms (`project-form.tsx:249`, `content-forms.tsx:121,320`). They show only
  for items marked SAMPLE; production has none.
- **The spreadsheet import template** (`lib/money-import.ts:41,55,60`,
  `app/admin/(staff)/money/import/template.csv/route.ts:5`): its one example row says SAMPLE on
  purpose. Delete it before importing.
- `lib/payments.ts:37`: no online payment provider registered yet (waits on section 1).
- `components/content/Marks.tsx`, `app/(site)/policies/[slug]/page.tsx:31`,
  `prisma/migrations/...content_admin/migration.sql:9`: comments describing the marks.
- **Development and tests only, never in production**: `prisma/seed.ts` (the SAMPLE seed; never
  run on production), `e2e/` and every `*.test.ts` file, `app/design/` (the design specimen,
  404 in production).
- **Planning documents**: `Danphil Daniel Website Plan.md`, `Build Prompts.md`, `CLAUDE.md`,
  `PRODUCT.md`, `DESIGN.md`, `docs/RUNBOOK.md` mention these words while describing the rules.
