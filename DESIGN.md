---
name: Danphil Daniel, Colihaut Constituency
description: Danphil's face and words first, and straight under them the record that backs them, every project and every dollar.
colors:
  ground: "#ffffff"
  ground-2: "#eef3f9"
  ink: "#101418"
  ink-muted: "#3d4a5c"
  rule: "#6b7a90"
  rule-soft: "#d9e1ea"
  night: "#0d2240"
  on-night: "#ffffff"
  night-soft: "#b9d0f0"
  action: "#2563c9"
  action-hover: "#1a4fa8"
  on-action: "#ffffff"
  data: "#0d2240"
  track: "#e3eaf3"
  money-in: "#2563c9"
  money-out: "#a8623a"
  fund-ground: "#ffffff"
  fund-ground-2: "#f3eff6"
  fund-ink: "#16121a"
  fund-ink-muted: "#4a4253"
  fund-rule: "#7d7386"
  fund-rule-soft: "#e0d8e4"
  fund-night: "#3a2244"
  fund-on-night: "#ffffff"
  fund-night-soft: "#e3d2e8"
  fund-action: "#5e3570"
  fund-action-hover: "#47285a"
  fund-on-action: "#ffffff"
  fund-data: "#3a2244"
  fund-track: "#ece4ef"
  fund-money-in: "#74509a"
  fund-money-out: "#a8623a"
  status-idea: "#59636c"
  status-planning: "#3d4a56"
  status-seeking-funds: "#6a4312"
  status-in-progress: "#1f4a54"
  status-completed: "#101418"
  status-on-hold: "#6b3b2a"
  status-advocating: "#101418"
  warning-bg: "#f4e9da"
  warning-fg: "#5e3a0d"
  warning-rule: "#a87a3c"
  error-bg: "#f6e4e1"
  error-fg: "#7e2416"
  error-rule: "#b4604f"
  emergency-bg: "#101418"
  emergency-fg: "#ffffff"
typography:
  display:
    fontFamily: "Schibsted Grotesk, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "3.125rem"
    fontWeight: 800
    lineHeight: 0.95
    letterSpacing: "-0.025em"
    fontFeature: "\"pnum\", \"lnum\""
  headline:
    fontFamily: "Schibsted Grotesk, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "2.625rem"
    fontWeight: 800
    lineHeight: 1.02
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Schibsted Grotesk, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "2.1875rem"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.025em"
  figure:
    fontFamily: "Schibsted Grotesk, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 800
    lineHeight: 1.25
    letterSpacing: "-0.025em"
    fontFeature: "\"pnum\", \"lnum\""
  quote:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, Noto Sans, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.375
  body:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, Noto Sans, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, Noto Sans, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 600
    lineHeight: 1.5
  caption:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, Noto Sans, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.45
rounded:
  sm: "4px"
  md: "8px"
  full: "9999px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "20px"
  "6": "24px"
  "8": "32px"
components:
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "{colors.on-action}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "8px 20px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.action-hover}"
    textColor: "{colors.on-action}"
  button-secondary:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.action}"
    rounded: "{rounded.md}"
    padding: "8px 20px"
    height: "48px"
  button-secondary-hover:
    backgroundColor: "{colors.ground-2}"
  button-quiet:
    textColor: "{colors.action}"
    rounded: "{rounded.md}"
    padding: "8px 20px"
    height: "48px"
  button-small:
    typography: "{typography.label}"
    padding: "6px 16px"
    height: "44px"
  button-disabled:
    backgroundColor: "{colors.ground-2}"
    textColor: "{colors.ink-muted}"
  link:
    textColor: "{colors.action}"
  link-hover:
    textColor: "{colors.action-hover}"
  band:
    backgroundColor: "{colors.night}"
    textColor: "{colors.on-night}"
    padding: "10px 16px"
  record-row:
    backgroundColor: "{colors.ground-2}"
    textColor: "{colors.data}"
    typography: "{typography.figure}"
    rounded: "{rounded.md}"
    padding: "8px 10px"
  record-row-hover:
    backgroundColor: "{colors.track}"
  card:
    backgroundColor: "{colors.ground}"
    rounded: "{rounded.md}"
    padding: "16px"
  card-ground-2:
    backgroundColor: "{colors.ground-2}"
  chip:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "0 16px"
    height: "44px"
  chip-selected:
    backgroundColor: "{colors.action}"
    textColor: "{colors.on-action}"
  tab:
    textColor: "{colors.ink-muted}"
    typography: "{typography.body}"
    padding: "0 12px"
    height: "48px"
  tab-current:
    textColor: "{colors.ink}"
  status-plate:
    rounded: "{rounded.sm}"
    size: "28px"
  progress-track:
    backgroundColor: "{colors.ground}"
    rounded: "{rounded.full}"
    height: "20px"
  progress-track-small:
    height: "14px"
  input:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
    height: "48px"
  banner-info:
    backgroundColor: "{colors.ground-2}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
  banner-warning:
    backgroundColor: "{colors.warning-bg}"
    textColor: "{colors.warning-fg}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
  banner-error:
    backgroundColor: "{colors.error-bg}"
    textColor: "{colors.error-fg}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
  banner-emergency:
    backgroundColor: "{colors.emergency-bg}"
    textColor: "{colors.emergency-fg}"
    padding: "16px"
  sticky-foot:
    backgroundColor: "{colors.ground}"
    padding: "10px 16px"
---

# Design System: Danphil Daniel, Colihaut Constituency

## Overview

**Creative North Star: "Portrait and Record"**

The site is Danphil's own page. His photo, his name and his own words open it, and directly beneath them sits the record that backs them: projects done, EC$ raised, EC$ spent. The person and the proof read as one thing. The page is white, names and headings are set in a bold, tight grotesque in night blue, one clear action blue marks everything you can press, and the record lives in a pale blue-grey field ruled into rows by hairlines. There is no ornament: no stripes, no pattern, no painted texture. Confidence comes from weight and plain arrangement, not from decoration.

The system serves people reading on cheap Android phones, often outdoors and on weak data, many of them elders. That is why it is light only, why the one downloaded face is a 12 KB subset used only for names, headings and big figures, why every press target is at least 44px, and why big text multiplies the whole scale by one ratio. It refuses two things: the faceless system page that hides the candidate, and the glossy poster campaign site where a photo stands in for facts. Photos are of Danphil out in the community, never studio shots, and the record always sits right under them.

Two owners share one set of components and must never blur. The campaign wears night blue (#0d2240) with action blue. The Constituency Development Fund wears aubergine (#3a2244) with plum, sets the same display face at open tracking instead of tight, and always carries the line "Independent of any party or government". The `data-brand` attribute swaps the whole palette and the display tracking; the components do not change.

**Key Characteristics:**
- White page; night blue for names, headings, the masthead band and the portrait's lower fade.
- One action blue, only on things you press.
- The record in a pale blue-grey field, figures in the display face, rows divided by 1px hairlines.
- Schibsted Grotesk 800 for names, headings and big figures; the phone's system sans for everything you read.
- Soft but not round: 8px on buttons, cards and fields; pills for chips, toggles and progress tracks; photos keep square corners.
- Flat; one soft lift only for things that float over the page.
- Light theme only; no party colours (no red, green or yellow brand colour) until UWP permission is confirmed.

## Colors

Two narrow brand palettes of one deep hue and one action hue each over pure white, plus a shared set of muted earth and slate marks that belong to neither brand.

### Primary
- **Night Blue** (#0d2240): the campaign's masthead band, the home portrait's fade and its placeholder frame, page and section titles, the quote, the "Why this website exists" panel, the current-tab underline, the rule on info and success notices, and the browser theme colour. Also the **data** colour: progress fill, big percentages, totals and record figures.
- **Action Blue** (#2563c9), deepening to **Deep Action** (#1a4fa8) on hover: buttons, links, selected chips, the "Why 60%?" summary, the focus ring and the text caret. It is #2563c9 rather than a lighter blue so links still pass AA on the pale record field.
- **Fund Aubergine** (#3a2244): the Fund's band and data colour, in every role Night Blue plays for the campaign.
- **Fund Plum** (#5e3570), deepening to (#47285a) on hover: the Fund's action colour.

### Secondary
- **Night Soft** (#b9d0f0 campaign, #e3d2e8 Fund): secondary words on the band (slogan, title line, the placeholder's words), list markers on night panels, and text selection.
- **Track** (#e3eaf3 campaign, #ece4ef Fund): unfinished progress segments and the record row's hover fill.

### Neutral
- **White** (#ffffff, both brands): the page and the ground of cards, chips, tables, fields and the sticky foot.
- **Record Field** (#eef3f9 campaign, #f3eff6 Fund): the second layer. The record row, the footer, alternate cards, info and success notices, hover fill on secondary and quiet buttons, tab counts, disabled controls.
- **Ink** (#101418 campaign, #16121a Fund): body text and the 2px rule under table heads.
- **Muted Ink** (#3d4a5c campaign, #4a4253 Fund): supporting text, labels, dates, the Kwéyòl lines, and Danphil's signature under the quote.
- **Rule** (#6b7a90 campaign, #7d7386 Fund): borders that must be seen (3:1 on both grounds): chip and field outlines, progress track outline, empty states.
- **Soft Rule** (#d9e1ea campaign, #e0d8e4 Fund): hairlines that only group: card borders, record-row dividers, tab baseline, disclosure rules.

### Shared marks and notices
- **Status marks**, shared by both brands and drawn from neither brand family: Idea slate (#59636c), Planning slate (#3d4a56), Seeking-funds umber (#6a4312), In-progress deep teal (#1f4a54), Completed ink (#101418), On-hold rust (#6b3b2a), Advocating ink (#101418).
- **Warning** (#f4e9da ground, #5e3a0d text, #a87a3c rule) and **Error** (#f6e4e1 ground, #7e2416 text, #b4604f rule): shared, outside both brand families.
- **Emergency** (#101418 with #ffffff): black and white with hazard bands; the loudest thing on the site.
- **Money in / out** on Every Dollar charts: money-in (#2563c9 campaign, #74509a Fund) and money-out copper (#a8623a), validated as a colour-blind-safe pair per brand.

### Named Rules
**The Press Blue Rule.** Action blue (Fund: plum) goes only on things you can press: buttons, links, selected chips, summaries. Static words, including Danphil's signature, are never set in it.

**The No Party Colour Rule.** No red, green or yellow brand colour anywhere until UWP permission is confirmed. Swap brand values in both `app/globals.css` and `lib/design/tokens.ts`; the token test fails if they drift or a pair drops below WCAG AA.

**The Separate Owners Rule.** The campaign and the Fund never share a brand colour. Info and success notices take the page's own brand colours, so the Fund never shows night or action blue; only status marks and warning, error and emergency notices are shared.

## Typography

**Display Font:** Schibsted Grotesk, one static weight (800), self-hosted through `next/font/local` as a 12 KB subset (basic Latin, the accents Kwéyòl headings use, dashes, curly quotes), `display: swap`, falling back to system-ui. A sturdy, slightly condensed grotesque. Applied to every `h1` and `h2` and through the `.display` class, always at 800 with proportional lining figures. Campaign tracking is tight (-0.025em); Fund tracking is open (0).

**Body Font:** the phone's own system sans (system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, Noto Sans). Nothing to download; lining figures by default.

**Mono:** ui-monospace, Cascadia Mono, Roboto Mono, Menlo, Consolas. Available, rarely used.

The scale steps by roughly 1.2 from a 17px body (14, 15, 17, 20, 24, 29, 35, 42, 50px). Every step is `calc(size * var(--type-scale))`; the big-text toggle sets `data-text="big"` on the root, which sets `--type-scale: 1.25` and enlarges every step together. A boot script applies the saved choice before first paint.

### Hierarchy
- **Display** (Schibsted 800, 50px, line-height 0.95): Danphil's name on the home page on wide screens, the big percentage on a progress bar, the action count on an advocating project.
- **Headline** (Schibsted 800, 42px, line-height 1.02): inner page titles in night blue (`PageHeader`), and the home name on phones from 400px (35px below that).
- **Title** (Schibsted 800, 35px, line-height 1.1): home section titles, money totals, the slogan on wide screens (29px on phones), the masthead name on wide screens (29px; 20px on phones).
- **Figure** (Schibsted 800, 24px, line-height 1.25; 20px on phones): the three record-row figures, without the EC$ prefix, which the row's footnote states.
- **Quote** (system sans 600, 20px, 18px on phones, line-height 1.375, measure 40ch): Danphil's first-person note in night blue, with his signature in 14px semibold muted ink beneath.
- **Body** (system sans 400, 17px, line-height 1.55, measure 65ch): reading text. Leads are 20px. Headings balance their wrap; paragraphs wrap pretty.
- **Label** (system sans 600, 15px, line-height 1.5): breadcrumbs, chip labels, status labels (700), money labels, help text, the Kwéyòl line under a heading.
- **Caption** (system sans 400 to 700, 14px, line-height 1.45): record labels, the SAMPLE tag (700, uppercase, 0.08em tracking) and the smallest notes.

### Named Rules
**The Display Is Not For Reading Rule.** The display face sets names, page and section titles and big figures only. Never a paragraph, a label, a button or a link.

**The Under Not Over Rule.** A Kwéyòl line sits under its heading in muted ink, always alongside clear English; nothing sits above a title as a small label.

**The One Ratio Rule.** Big text multiplies every step by 1.25 through `--type-scale`. Never size a single element up for big text, and never set a type size outside the scale.

## Layout

Mobile first and readable at 320px wide. Spacing keeps Tailwind's 4px module (4, 8, 12, 16, 20, 24, 32px), with 2px half-steps (6px, 10px) only inside controls.

Page content sits in a centred column up to 72rem with 16px side padding; reading text holds to 65ch, leads to 55ch, the quote to 40ch. Breakpoints are Tailwind's defaults (640, 768, 1024px) plus small fixed steps (360, 400px) for the masthead and home name; they only add columns or step type. Tables respond to their container, not the viewport: below 36rem wide they stack each row into a ruled card with the column name beside each value.

The home opening is one set of elements placed by a grid. On a phone the portrait runs edge to edge (square, 4:3 from 640px), the name, title line and slogan sit on its night-blue fade at its foot, then the quote, the record row and "See the projects" follow in the white column. From 768px the portrait takes the left (7 parts, 4:5) and the words sit beside it (5 parts) with a 40px gap; the quote and record drop under a hairline. On wide screens the menu runs as tabs under the band; below 1024px it is a disclosure panel.

On a phone, content pages end in a sticky foot that stays within its parent: the "Last updated" stamp and the WhatsApp action, always in reach of a thumb, one row even at 320px.

Explainers a reader needs once are native disclosures, closed at first, so the page's own figures come first on a phone.

## Elevation & Depth

Flat. Depth comes from the record field and hairline rules, never from shadows on content. Cards, notices, tables, the record row and controls carry no shadow.

**Shadow Vocabulary**
- **lift** (`0 1px 2px rgb(16 20 24 / 0.08), 0 6px 16px -4px rgb(16 20 24 / 0.14)`): things that float over the page, such as the open menu panel.
- **lift-up** (`0 -1px 2px rgb(16 20 24 / 0.08), 0 -6px 16px -4px rgb(16 20 24 / 0.14)`): the same lift for bars fixed to the bottom edge; the shadow falls upward. Used by the sticky foot.

### Named Rules
**The Only Floaters Lift Rule.** A shadow means "this is above the page". Only the sticky foot and the open menu get one; a card never does.

## Shapes

Soft but not round. 8px corners on buttons, cards, fields, notices, the record row and the night panel; 4px on status plates, tags, tab counts, milestone ticks and date stamps. Pills (full radius) for things you toggle or filter and for measures: filter chips, the Menu and Big-text buttons, the progress track and its end segments, and the Advocating status plate. Photos and the portrait keep square corners, edge to edge on a phone. Borders are 1px hairlines for grouping (cards, record dividers, disclosures), 2px where a control must be seen (buttons, chips, fields, status plates) and under table heads in ink, and 4px for the current-tab underline.

Patterns carry meaning, never decoration: dashed outlines mean "not yet" (Idea plate, empty states, a weathered date stamp); 45-degree hatching means "paused or faded" (On-hold plate, weathered stamp); black and white hazard bands mean emergency.

## Components

### Buttons
Solid and plain. 2px border, 8px corners, semibold system sans, icon and label with an 8px gap. Medium is 48px tall with 20px sides at 17px; small is 44px tall with 16px sides at 15px; both stay above 44px in big text.
- **Primary:** action fill, white text; hover deepens to action-hover.
- **Secondary:** white fill, action border and text; hover fills the record field.
- **Quiet:** no border or fill, underlined action text; hover fills the record field.
- **States:** press nudges down 1px; disabled is the record field with soft rule and muted text; loading shows a spinner beside the kept label and blocks repeat presses. Focus is the global 3px action outline at 2px offset (white inside the band and on night panels). Transitions use the fast duration.
- **ButtonLink** shares the look for navigation; **ShareOnWhatsApp** is a primary button that is a plain `wa.me` link with the page title, no script.

### Links
Underlined action text, always: 1.5px underline at 0.2em offset, thickening to 3px on hover. External links add a small arrow icon and a spoken hint. A plain `<a>` takes `LINK_CLASSES` (the `.link` class); a link given no classes gets the same look from the base styles; any class opts out. A link standing on its own line is at least 44px tall. Links, buttons (`.btn` + `.btn-md`/`.btn-sm` + `.btn-primary`/`.btn-secondary`/`.btn-quiet`) and tags (`.tag`) are named component classes in `app/globals.css`, not long utility strings, because every class string is sent twice per page.

### Band (masthead)
A flat night-blue field, white letters, no stripe and no shadow, 10px by 16px padding. It carries the name in the display face and the slogan in 14px semibold night-soft, then the pill Big-text toggle and the pill Menu button (both 44px, outlined in white). Used for the masthead only; the home portrait's foot uses the same night blue as a fade. Never a box around ordinary content.

### Portrait and note (signature)
The home opening: Danphil's photo in the community (pre-sized WebP at 480 and 960px, high fetch priority, alt text naming the place), square corners, his name, title line and slogan on its night-blue fade; then the Kwéyòl greeting in muted ink, his first-person note in the quote style and his signature beneath. Until a consented photo is chosen, the frame is plain night blue with a camera icon and a "To do" tag, never a stock picture.

### Record row (signature)
Three figures (Projects done, Raised, Spent) in the record field, 8px corners, divided by 1px soft-rule hairlines; labels in 14px muted caption, figures in the display face in the data colour, money rounded to the dollar with the prefix moved to a footnote: "EC$, to the nearest dollar. Approved entries only." (plus the SAMPLE tag while sample data shows). Screen readers hear the exact spoken amount. The whole row is one link to Every Dollar; hover fills it with track. A placeholder of the same height holds its place while it streams.

### Cards
A plain panel: 1px soft-rule hairline, 8px corners, 16px padding, white or record-field fill, no shadow. Never nest one card in another.

### Chips (filters)
Filters are links, so each choice is a shareable URL and works without JavaScript. 44px tall pills, 2px rule border, 16px sides, 15px semibold. Hover turns border and text to action. Selected fills with action and shows a tick, so the choice reads without colour. Counts sit in parentheses in regular weight.

### Tabs
Tabs are links: each tab is its own URL. 48px tall, 12px sides, on a 2px soft-rule baseline that every wrapped row keeps. Current: 4px night underline, bold ink, `aria-current`. Others: muted ink, rule underline on hover. Counts sit in a small record-field box.

### Inputs
48px tall (text areas 128px), 2px rule border, 8px corners, 12px sides, 17px text on white. Label above in semibold, hint below it in 14px muted ink, error under the box in 14px semibold error text with the border turning to the error rule. Checkboxes are 24px with the action accent.

### Status marks
A 28px plate holding a 16px icon, then the label in bold ink with no box around it, so it never looks like a button. The plate's shape carries the stage: dashed outline (Idea), solid outline (Planning), filled (Seeking funds, In progress), filled with an extra outline frame (Completed), filled and hatched (On hold, always followed by its reason), round outline (Advocating). Shared by both brands.

### Progress bar
Calculated from milestones only; there is no way to pass a percentage. The percentage above (display size; 14px bold in lists), "3 of 5 done" opposite; then a pill track (20px, 14px in lists) with a 1px rule outline, 3px inner padding and one segment per milestone with 3px gaps, sized by weight or shared equally, data colour when done and track when not. Beneath it a native disclosure, "Why 60%? Tap to see each step", lists every milestone with a small tick box and its date. With no milestones there is no track at all, only a plain sentence saying why.

### Action tally
For advocating projects, in place of a bar: a display-size count, "actions taken, last one 12 Jan", and a disclosure listing every action by date.

### Money
EC$ amounts with the cents shown, everywhere except the record row. Totals are in the display face (35px, data colour); amounts in tables and text are semibold body in tabular figures. An optional "≈ US$" line sits under it in muted caption.

### Charts
Every Dollar draws charts as plain HTML bars on the server (no script), each value printed at its tip, a key for two series, and a "See these numbers as a table" view, in the money-in and money-out colours.

### Tables
A ledger: 2px ink rule under the head, bold 15px headers, 1px soft-rule row lines, numbers right-aligned in tabular figures. Below 36rem of container width each row stacks into a card (2px soft rule, 8px corners); a column marked `wide` sits left-aligned under its label.

### Notices (banners)
1px border, 8px corners, 12px by 16px padding, a 22px icon, bold title spoken with its kind ("Warning:", "Problem:") so it never depends on colour or icon. Info and success use the record field with a night rule (per brand); warning and error use the shared tints. Error is announced as an alert. Emergency is full-bleed black with white text, a display-face title, and 8px black and white hazard bands above and below; used only when emergency mode is on.

### Date stamp
"Last updated 14 Dec 2026" with a clock icon, in muted caption. After two weeks it gains a soft-rule frame and says how long it has been; after six weeks it turns into a dashed, hatched frame in full ink and says "No update for ...".

### Smaller pieces
- **Night panel:** on the home page, "Why this website exists" is a night-blue panel with 8px corners, a display title and a night-soft lead. One per page at most.
- **Breadcrumbs:** 15px, linked crumbs underlined in action blue at 44px tap height, chevron separators, the current page bold and unlinked.
- **Empty state:** a 1px dashed rule outline, 8px corners, a folder icon, a bold title and a sentence saying why it is empty and what will appear.
- **SAMPLE tag:** a 1.5px ink outline, 4px corners, bold uppercase 14px with 0.08em tracking; never coloured. Spoken as "(sample data, not real)".
- **Big-text toggle:** a 44px pill that sets `data-text="big"` and remembers the choice; pressed, it fills.
- **File picker:** the native `<input type="file">`, its button drawn as a secondary button (2px action border, 8px corners, 44px tall).
- **Share images:** link previews use the same night band, white name in the display face and night-soft slogan, flat colours only.
- **Inline marks in text** (approved, waiting, needs redacting) use the drawn icons, never ✓, ⏳ or ⚠ characters, which Android draws as colour emoji.

## Do's and Don'ts

### Do:
- **Do** set every colour through the tokens (`bg-ground`, `text-action`, `var(--c-night)`) and let `data-brand="campaign"` or `data-brand="fund"` choose the palette.
- **Do** keep every press target at least 44px tall (buttons 48px; small buttons, chips, toggles and breadcrumbs 44px), also in big text.
- **Do** pair every status with an icon plate and a text label, and every notice with a spoken kind.
- **Do** build progress only from milestones, and give every bar its "Why N%?" disclosure.
- **Do** keep the record directly under Danphil's words, and say what a figure is (EC$, rounded, approved entries only) whenever it is rounded or grouped.
- **Do** make tabs and filter chips plain links, so each view is a shareable URL that works without JavaScript.
- **Do** keep motion short and state-only: 150ms for colour changes, 200ms for the disclosure chevron, 250ms at most, with the exponential ease-out (cubic-bezier(0.16, 1, 0.3, 1)); all durations drop to near zero under reduced motion.
- **Do** keep every new text and background pair in `contrastPairs()` so the WCAG AA test covers it.

### Don't:
- **Don't** use red, green or yellow as a brand colour, or any colour tied to a party, until UWP permission is confirmed.
- **Don't** let the Fund show night or action blue, or the campaign show aubergine; only status marks and warning, error and emergency notices are shared.
- **Don't** add a dark theme; the site is light only for now.
- **Don't** set body text, labels, buttons or links in the display face, or put a small label above a heading.
- **Don't** use a studio shot or stock picture of Danphil; an unchosen photo stays an honest "To do" frame.
- **Don't** round photos; they keep square corners.
- **Don't** put a shadow on a card, notice, table or the record row; only the sticky foot and the open menu lift.
- **Don't** mark an item with a bar down one side (menu item, log entry, timeline cell); use full-width rules, a tint or a leading icon.
- **Don't** use the night band or panel as decoration around ordinary content.
- **Don't** type a percentage by hand or draw a bar that is not computed from milestones.
- **Don't** add stripes, textures or patterns that carry no meaning.
- **Don't** download a second font or another weight.
