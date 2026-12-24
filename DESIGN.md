---
name: Danphil Daniel, Colihaut Constituency
description: Every project, the plan, and every dollar raised and spent, painted like a Colihaut fishing boat.
colors:
  ground: "#fbfaf6"
  ground-2: "#efede6"
  ink: "#101418"
  ink-muted: "#3d4a56"
  rule: "#75828e"
  rule-soft: "#d5dbe0"
  hull: "#0f2a47"
  on-hull: "#fbfaf6"
  stripe: "#bfd9ec"
  action: "#1a4e8c"
  action-hover: "#123a6a"
  on-action: "#ffffff"
  data: "#0f2a47"
  track: "#e1e8ef"
  money-in: "#1f5c99"
  money-out: "#a8623a"
  fund-ground: "#faf8f5"
  fund-ground-2: "#eeeaef"
  fund-ink: "#16121a"
  fund-ink-muted: "#4a4253"
  fund-rule: "#857b8d"
  fund-rule-soft: "#dcd5df"
  fund-hull: "#3a2244"
  fund-on-hull: "#faf8f5"
  fund-stripe: "#e3d2e8"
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
    fontFamily: "Big Shoulders Display, Arial Narrow, system-ui, sans-serif"
    fontSize: "3.125rem"
    fontWeight: 800
    lineHeight: 0.95
    letterSpacing: "0.01em"
    fontFeature: "\"tnum\", \"lnum\""
  headline:
    fontFamily: "Big Shoulders Display, Arial Narrow, system-ui, sans-serif"
    fontSize: "2.625rem"
    fontWeight: 800
    lineHeight: 0.9
    letterSpacing: "0.01em"
    fontFeature: "\"tnum\", \"lnum\""
  title:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, Noto Sans, sans-serif"
    fontSize: "1.8125rem"
    fontWeight: 700
    lineHeight: 1.2
  subtitle:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, Noto Sans, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.45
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
  sm: "2px"
  md: "4px"
  lg: "8px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "20px"
  "6": "24px"
  "10": "40px"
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
    rounded: "{rounded.md}"
    padding: "0 12px"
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
  painted-band:
    backgroundColor: "{colors.hull}"
    textColor: "{colors.on-hull}"
    padding: "12px 16px"
  reg-code:
    textColor: "{colors.data}"
    typography: "{typography.headline}"
  progress-track:
    backgroundColor: "{colors.ground}"
    rounded: "{rounded.sm}"
    height: "28px"
  progress-track-small:
    height: "16px"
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

**Creative North Star: "The Painted Boat"**

Every page is painted like a Colihaut fishing boat pulled up on the beach: a hull-white ground, a deep gunwale band carrying the owner's name, a pale pinstripe under it, and a registration code painted on the bow of every project. The reader should know whose page it is from the band alone, read the code and the status mark, and see the money and the milestones without hunting. Nothing here is a poster; the paint labels, it does not shout.

The system serves people reading on cheap Android phones, often outdoors in bright sun and on weak data, many of them elders. That is why it is light only, why the only downloaded face is one small condensed display font, why every press target is at least 44px, and why big text multiplies the whole scale by one ratio rather than enlarging a few pieces. It refuses the campaign-poster default: no candidate-photo hero, no party-colour header, no grid of soft rounded cards with drop shadows.

Two owners share one set of components and must never blur. The campaign paints a night-navy hull with a single thick sky pinstripe and capital lettering. The Constituency Development Fund paints an aubergine hull with a double hairline lilac stripe and mixed-case lettering, and always carries the line "Independent of any party or government". The `data-brand` attribute swaps the whole palette and the lettering style; the components do not change.

**Key Characteristics:**
- Hull-white ground with a deep painted band (masthead and section openers only) and an 8px pinstripe beneath it.
- Sign-painted condensed lettering (Big Shoulders Display, weight 800) for names, project codes and big numbers only; the phone's system sans for everything you read.
- 2px painted rules and nearly square corners (2px and 4px); flat, with one soft lift reserved for things that float.
- Status reads in greyscale: a small plate whose shape (dashed, outlined, filled, hatched, round) carries the stage.
- Striped tracks whose segments are milestones; every percentage explains itself on tap without JavaScript.
- Light theme only; no party colours (no red, green or yellow brand paint) until UWP permission is confirmed.

## Colors

Two narrow brand palettes of one deep hull hue each over warm off-white, plus a shared set of muted earth and slate marks that belong to neither brand.

### Primary
- **Night Hull** (#0f2a47): the campaign's gunwale band (masthead, section openers), the rule on info and success notices, the current-tab underline, and the browser theme colour. Also the **data** colour: progress fill, painted percentages, totals and registration codes.
- **Harbour Blue** (#1a4e8c), deepening to **Deep Harbour** (#123a6a) on hover: the campaign's action paint. Buttons, links, selected chips, the "Why 60%?" summary, the focus ring and the text caret.
- **Fund Aubergine** (#3a2244): the Fund's hull and data colour, in every role Night Hull plays for the campaign.
- **Fund Plum** (#5e3570), deepening to (#47285a) on hover: the Fund's action paint.

### Secondary
- **Sky Pinstripe** (#bfd9ec): the campaign's stripe under the band, the slogan lettered on the band, and text selection.
- **Lilac Pinstripe** (#e3d2e8): the Fund's stripe, tagline and selection.
- **Track** (#e1e8ef campaign, #ece4ef Fund): the hatch in unfinished milestone segments.

### Neutral
- **Hull White** (#fbfaf6 campaign, #faf8f5 Fund): the page ground and the ground of cards, chips, tables and the sticky foot.
- **Sun-Bleached** (#efede6 campaign, #eeeaef Fund): the second layer. Alternate cards, info and success notices, hover fill on secondary and quiet buttons, tab counts, disabled controls.
- **Ink** (#101418 campaign, #16121a Fund): body text and the ruled frame around money boxes and table heads.
- **Muted Ink** (#3d4a56 campaign, #4a4253 Fund): supporting text, labels, dates, the fresh date stamp.
- **Rule** (#75828e campaign, #857b8d Fund): borders that must be seen (3:1 on both grounds): chip outlines, empty states, weathered stamps.
- **Soft Rule** (#d5dbe0 campaign, #dcd5df Fund): hairlines that only group: card borders, tab baseline, explain-row rules.

### Shared marks and notices
- **Status marks**, shared by both brands and drawn from neither brand family: Idea slate (#59636c), Planning slate (#3d4a56), Seeking-funds umber (#6a4312), In-progress deep teal (#1f4a54), Completed ink (#101418), On-hold rust (#6b3b2a), Advocating ink (#101418).
- **Warning** (#f4e9da ground, #5e3a0d text, #a87a3c rule) and **Error** (#f6e4e1 ground, #7e2416 text, #b4604f rule): shared, outside both brand families.
- **Emergency** (#101418 with #ffffff): black and white with hazard bands; the loudest thing on the site.

### Named Rules
**The Action Paint Rule.** Action paint (Harbour Blue, Fund Plum) goes only on things you can press: buttons, links, selected chips, summaries. Nothing static is ever painted in it.

**The No Party Paint Rule.** No red, green or yellow brand paint anywhere until UWP permission is confirmed. Swap brand values in both `app/globals.css` and `lib/design/tokens.ts`; the token test fails if they drift or a pair drops below WCAG AA.

**The Separate Hulls Rule.** The campaign and the Fund never share a brand colour. Info and success notices take the page's own brand paint, so the Fund never shows campaign blue; only status marks and warning, error and emergency notices are shared.

## Typography

**Display Font:** Big Shoulders Display (one static weight, 800, Latin-1 subset, 12 KB, self-hosted through `next/font/local`, `display: swap`; another weight needs a new font file), falling back to Arial Narrow and system-ui. A condensed sign-painter's face, applied through the `.paint` class at weight 800 with tabular lining figures. Campaign lettering is uppercase with 0.01em tracking; Fund lettering is mixed case with no tracking.

**Body Font:** the phone's own system sans (system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, Noto Sans). Nothing to download; lining figures by default.

**Mono:** ui-monospace, Cascadia Mono, Roboto Mono, Menlo, Consolas. Available, rarely used.

The scale steps by roughly 1.2 from a 17px body (14, 15, 17, 20, 24, 29, 35, 42, 50px). Every step is `calc(size * var(--type-scale))`; the big-text toggle sets `data-text="big"` on the root, which sets `--type-scale: 1.25` and enlarges every step together. A boot script applies the saved choice before first paint.

### Hierarchy
- **Display** (Big Shoulders 800, 50px, line-height 0.95): the big painted percentage on a progress bar and the action count on an advocating project.
- **Headline** (Big Shoulders 800, 42px, line-height 0.9): the registration code (BIO-01) with a 4px data-colour underline; page titles in the band at the same size.
- **Painted secondary** (Big Shoulders 800, 35px and 29px): painted money totals (35px), the name in the masthead (35px), section openers (35px), the emergency title (29px). The slogan or tagline on the band is painted at 17px in the stripe colour.
- **Title** (system sans 700, 29px, line-height 1.2): project and page headings.
- **Subtitle** (system sans 700, 20px, line-height 1.45): card and empty-state headings.
- **Body** (system sans 400, 17px, line-height 1.55, measure 65ch): reading text. Headings balance their wrap; paragraphs wrap pretty.
- **Label** (system sans 600, 15px, line-height 1.5): breadcrumbs, chip labels, status labels (700), money labels, help text.
- **Caption** (system sans 400 to 700, 14px, line-height 1.45): the SAMPLE tag (700, uppercase, 0.08em tracking) and the smallest notes.

### Named Rules
**The Paint Is Not For Reading Rule.** The display face letters names, registration codes and big numbers only. Never a paragraph, a label, a button or a link.

**The One Ratio Rule.** Big text multiplies every step by 1.25 through `--type-scale`. Never size a single element up for big text, and never set a type size outside the scale.

## Layout

Mobile first and readable at 320px wide. Spacing keeps Tailwind's 4px module (4, 8, 12, 16, 20, 24, 40px), with 2px half-steps (6px, 10px) only inside controls. Bands and stripes sit on the same module: the pinstripe is 8px tall (4+4 campaign, 2+2+2+2 Fund) and the band reserves 8px below for it.

Page content sits in a centred column up to 72rem with 16px side padding; reading text holds to 65ch. Breakpoints are Tailwind's defaults (640, 768, 1024px), used only to add grid columns. Tables respond to their container, not the viewport: below 36rem wide they stack each row into a ruled card with the column name beside each value.

On a phone, content pages end in a sticky foot that stays within its parent: the "Last updated" stamp and the WhatsApp action, always in reach of a thumb. It stays one row even at 320px: the stamp wraps its own words, and under 400px the button reads "Share" beside the WhatsApp mark (still spoken as "Share on WhatsApp").

Explainers that a reader needs once ("How to read this page", "Our rules for money", the project filters) are native disclosures, closed at first, so the page's own figures come first on a phone. Filters open themselves once one is chosen.

## Elevation & Depth

Flat. Depth comes from painted rules (2px borders) and the second ground layer, never from shadows on content. Cards, notices, tables and controls carry no shadow.

**Shadow Vocabulary**
- **lift** (`0 1px 2px rgb(16 20 24 / 0.08), 0 6px 16px -4px rgb(16 20 24 / 0.14)`): things that float over the page, such as open menus.
- **lift-up** (`0 -1px 2px rgb(16 20 24 / 0.08), 0 -6px 16px -4px rgb(16 20 24 / 0.14)`): the same lift for bars fixed to the bottom edge; the shadow falls upward. Used by the sticky foot.

### Named Rules
**The Only Floaters Lift Rule.** A shadow means "this is above the page". Only sticky bars and open menus get one; a card never does.

## Shapes

Painted corners stay nearly square: 2px for plates, tags, tracks and date stamps; 4px for buttons, chips, cards and notices; 8px exists but is rare. The one round form is the Advocating status plate. Borders are 2px painted rules almost everywhere, 4px for the registration-code underline and the current-tab underline, 1.5px for the SAMPLE tag outline.

Patterns carry meaning, never decoration: dashed outlines mean "not yet" (Idea plate, empty states, a weathered date stamp); 45-degree hatching means "paused or faded" (On-hold plate, weathered stamp); the 4px vertical hatch in a track means "milestone not done"; black and white hazard bands mean emergency.

## Components

### Buttons
Solid painted planks you can press. 2px border, 4px corners, semibold system sans, icon and label with an 8px gap. Medium is 48px tall with 20px sides at 17px; small is 44px tall with 16px sides at 15px; both stay above 44px in big text.
- **Primary:** action fill, white text; hover deepens to action-hover.
- **Secondary:** ground fill, action border and text; hover fills sun-bleached.
- **Quiet:** no border or fill, underlined action text; hover fills sun-bleached.
- **States:** press nudges down 1px; disabled is sun-bleached with soft rule and muted text; loading shows a spinner beside the kept label and blocks repeat presses. Focus is the global 3px action outline at 2px offset (stripe-coloured inside the band). Transitions use the fast duration.
- **ButtonLink** shares the look for navigation; **ShareOnWhatsApp** is a primary button that is a plain `wa.me` link with the page title, no script.

### Links
Underlined action text, always: 1.5px underline at 0.2em offset, thickening to 3px on hover. External links add a small arrow icon and a spoken hint. A plain `<a>` (a jump to `#entry-12`, a file opening in a new tab) takes `LINK_CLASSES` (the `.link` class): the CSS reset otherwise leaves it looking like ordinary text. A link standing on its own line (not inside a sentence) is at least 44px tall (`inline-flex min-h-11 items-center`). A link given no classes at all gets the same paint from the base styles, so it never reads as plain text; any class opts it out, so a styled link must carry `LINK_CLASSES` or a button look. Links, buttons (`.btn` + `.btn-md`/`.btn-sm` + `.btn-primary`/`.btn-secondary`/`.btn-quiet`) and tags (`.tag`) are named component classes in `app/globals.css`, not long utility strings, because every class string is sent twice per page (HTML and React payload); utilities next to them still win.

### Cards
A ruled panel: 2px soft-rule border, 4px corners, 16px padding, ground or sun-bleached fill, no shadow. May carry a registration code above its content. Never nest one card in another.

### Chips (filters)
Filters are links, so each choice is a shareable URL and works without JavaScript. 44px tall, 2px rule border, 4px corners, 15px semibold. Hover turns border and text to action. Selected fills with action paint and shows a tick, so the choice reads without colour. Counts sit in parentheses in regular weight.

### Tabs
Tabs are links: each tab is its own URL. 48px tall, 12px sides, on a 2px soft-rule baseline; when they wrap on a narrow phone, every row sits on its own piece of the rule. Current: 4px hull underline, bold ink, `aria-current`. Others: muted ink, rule-coloured underline on hover. Counts sit in a small sun-bleached box.

### Status marks
A 28px painted plate holding a 16px icon, then the label in bold ink with no box around it, so it never looks like a button. The plate's shape carries the stage: dashed outline (Idea), solid outline (Planning), filled (Seeking funds, In progress), filled with an extra outline frame (Completed), filled and hatched (On hold, always followed by its reason), round outline (Advocating). Shared by both brands.

### Progress bar (signature)
Calculated from milestones only; there is no way to pass a percentage. A painted percentage above (display size), "3 of 5 done" opposite; then a 28px track (16px in lists) with a 2px data border and one segment per milestone, sized by weight or shared equally, painted solid when done and hatched when not. Beneath it a native disclosure, "Why 60%? Tap to see each step", lists every milestone with a small tick plate and its date. With no milestones there is no track at all (an empty one would read as 0%), only a plain sentence saying why.

### Action tally
For advocating projects, in place of a bar: a painted count, "actions taken, last one 12 Jan", and a disclosure listing every action by date.

### Money
EC$ amounts in tabular figures. Totals are painted (35px, data colour); amounts in tables and text are semibold body. An optional "≈ US$" line sits under it in muted caption. On a project page, Raised and Spent sit side by side in a two-cell box ruled 2px in ink.

### Charts
Every Dollar draws charts as plain HTML bars on the server (no script): thin bars with a 4px rounded end, each value printed at its tip, a key for two series, and a "See these numbers as a table" view. Money in is `money-in` (campaign blue, Fund violet), money out is `money-out` (copper), a pair checked for colour blindness on each brand ground.

### Tables
A ledger: 2px ink rule under the head, bold 15px headers, numbers right-aligned in tabular figures. Below 36rem of container width each row stacks into a ruled card. A column holding a sentence (who checked it, what it was for) is marked `wide`: stacked, it sits left-aligned under its label instead of squeezed to the right.

### Notices (banners)
2px border, 4px corners, 12px by 16px padding, a 22px icon, bold title spoken with its kind ("Warning:", "Problem:") so it never depends on colour or icon. Info and success use sun-bleached with a hull rule (per brand); warning and error use the shared tints. Error is announced as an alert. Emergency is full-bleed black with white text, a painted title, and 8px black and white hazard bands above and below; used only when emergency mode is on.

### Painted band and registration code
The band is the hull colour with an 8px pinstripe below, 12px by 16px padding; it carries the painted name and the slogan or tagline in the stripe colour, and a 44px outlined menu square on the right. Used for the masthead and major section openers only. The registration code is a painted code (BIO-01) with a 4px underline in the data colour and the village name beside it in painted muted ink.

### Date stamp
"Last updated 14 Dec 2026" with a clock icon, in muted caption. It weathers: after two weeks it gains a soft-rule frame and says how long it has been; after six weeks it turns into a dashed, hatched frame in full ink and says "No update for ...".

### Smaller pieces
- **Breadcrumbs:** 15px, linked crumbs underlined in action paint at 44px tap height, chevron separators, the current page bold and unlinked.
- **Empty state:** a dashed rule outline, a folder icon, a bold title and a sentence saying why it is empty and what will appear.
- **SAMPLE tag:** a 1.5px ink outline, bold uppercase 14px with 0.08em tracking; never coloured. Spoken as "(sample data, not real)".
- **Big-text toggle:** sets `data-text="big"` and remembers the choice.
- **File picker:** the native `<input type="file">`, its button painted as a secondary button (2px action border, 44px tall) by the base styles; the chosen file name sits beside it in muted ink.
- **Inline status marks in text** (approved, waiting, needs redacting) use the drawn icons (`CompletedIcon`, `ClockIcon`, `WarningIcon`), never ✓, ⏳ or ⚠ characters, which Android draws as colour emoji.

## Do's and Don'ts

### Do:
- **Do** set every colour through the tokens (`bg-ground`, `text-action`, `var(--c-hull)`) and let `data-brand="campaign"` or `data-brand="fund"` choose the palette.
- **Do** keep every press target at least 44px tall (buttons 48px, small buttons, chips and breadcrumbs 44px), also in big text.
- **Do** pair every status with an icon plate and a text label, and every notice with a spoken kind.
- **Do** build progress only from milestones, and give every bar its "Why N%?" disclosure.
- **Do** make tabs and filter chips plain links, so each view is a shareable URL that works without JavaScript.
- **Do** keep motion short and state-only: 150ms for colour changes, 200ms for the disclosure chevron, 250ms at most, with the exponential ease-out (cubic-bezier(0.16, 1, 0.3, 1)); all durations drop to near zero under reduced motion.
- **Do** keep every new text and background pair in `contrastPairs()` so the WCAG AA test covers it.

### Don't:
- **Don't** use red, green or yellow as brand paint, or any colour tied to a party, until UWP permission is confirmed.
- **Don't** let the Fund show campaign navy or blue, or the campaign show aubergine; only status marks and warning, error and emergency notices are shared.
- **Don't** add a dark theme; the site is light only for now.
- **Don't** set body text, labels, buttons or links in the display face.
- **Don't** put a shadow on a card, notice or table; only sticky bars and open menus lift.
- **Don't** mark an item with a bar down one side (menu item, log entry, timeline cell); use full-width rules, a tint or a leading icon.
- **Don't** use the painted band as decoration around ordinary content.
- **Don't** type a percentage by hand or draw a bar that is not computed from milestones.
- **Don't** round corners past 8px, except the Advocating plate.
- **Don't** download a second font.
