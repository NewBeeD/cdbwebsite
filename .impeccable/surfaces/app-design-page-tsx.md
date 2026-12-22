---
version: 1
slug: "app-design-page-tsx"
primary_target: "app/design/page.tsx"
related_targets: ["components/ui","app/globals.css"]
---

# Surface brief: design system and /design page

- Scope: site-wide tokens (colour, type with big-text mode, spacing, radius, shadow, motion), base components in components/ui, and a dev-only /design specimen page showing both brands and big text.
- Mode: Read (the public site is read to understand projects and money; admin screens later inherit the same atoms in Operate register).
- Audience: residents of Colihaut, Dublanc (incl. Syndicate) and Bioche on cheap Android phones, often outdoors in sun, on weak data; elders included. Diaspora second.
- Job: give every later page the same trustworthy, readable vocabulary; the campaign and the Fund must never blur.
- Constraints: light theme only for now (user, 21 Dec 2026); no party colours anywhere until UWP permission (no red, green or yellow brand paint); Fund clearly separate (own palette and mark style, same components); WCAG AA, 44px targets, 320px wide, one small self-hosted display face at most, status never by colour alone, progress explanations work on tap without JS.
- Open decisions: party colours, Fund name and mark, logo/wordmark.

## Direction contract

THESIS: The site is painted like a Colihaut fishing boat: white hull, a deep gunwale band carrying the name, registration codes painted on every project, stripes that count. It refuses the campaign-poster default (candidate photo hero, party-colour header, rounded card grid).

OWN-WORLD: Hull-white ground; a night-hull navy band with a pale sky pinstripe as masthead and section openers; condensed sign-painter capitals (Big Shoulders Display) only for names, codes and big numbers; system sans for reading; 2px painted rules and square-ish 4px corners; striped tracks whose ticks are milestones. Fund: aubergine hull, lilac pinstripe, double stripe, mixed-case lettering. Raises: staleness weathers the date stamp (depot blind); status is a painted mark shape (cutting bench); explanation pinned beside each bar (daylight section); action paint only on pressable things (drawcord cape); every band and stripe on a 4px module (Studio Dumbar); big text steps the whole scale by one ratio (Emigre).

STORY: A reader opens a WhatsApp link, sees whose page it is from the band, reads the project code and status mark, taps "Why 60%?" to see the milestones, checks EC$ raised and spent, and shares it back.

FIRST VIEWPORT: Phone 390 wide: navy band with painted name and slogan, 44px menu square right; breadcrumb; painted code (BIO-01) and village; title with SAMPLE tag; status mark; big painted percent, striped milestone track, tap-to-explain row; two-cell ruled money box; sticky foot with Last updated and the WhatsApp action.

FORM: Painted boat, grounded candidate 3 of 7 (assigned), seed:72f5d01bd58de0a6.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
