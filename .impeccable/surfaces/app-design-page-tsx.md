---
version: 1
slug: "app-design-page-tsx"
primary_target: "app/design/page.tsx"
related_targets: ["components/ui","app/globals.css"]
---

# Surface brief: design system and /design page (redesign: Portrait and record)

- Scope: site-wide replacement of the visual world: tokens (colour, type with big-text mode, spacing, radius, shadow, motion), base components in components/ui, the public frame, the home page first, then every public page; the dev-only /design specimen shows both brands and big text.
- Mode: Persuade for the home page (the first surface this direction proves); Read for the record pages (projects, Every Dollar, plan); admin inherits the atoms in Operate register.
- Audience: residents of Colihaut, Dublanc (incl. Syndicate) and Bioche on cheap Android phones, often outdoors in sun, on weak data; elders included. Diaspora second.
- Job: put Danphil himself first and make the record easy to trust and check; the campaign and the Fund must never blur.
- User answers (24 Dec 2026): disliked the Painted boat for being not warm or personal and looking plain/unfinished; wants energy, then asked for calmer, more serious, modern and polished, bolder, and more of Danphil himself. Rejected Madras check, Shop signboards, Cricket scoreboard, Fete flyer, Reef dive, and the plain usual campaign site.
- Constraints: light theme; no party colours until UWP permission (no red, green or yellow brand paint); Fund clearly separate (own palette, same components); WCAG AA, 44px targets, 320px wide, system fonts for reading, one small self-hosted display face at most; status never by colour alone; progress explanations work on tap without JS; photos are compressed WebP through photoSources(); never stock photos as if real people.
- Proof needed: real photos of Danphil in the villages (user has them, not yet in the repo); his own short note (wording TODO-CONFIRM).
- Open decisions: party colours, Fund name and mark, logo/wordmark, Danphil's note wording, which photos.

## Direction contract

THESIS: The site is Danphil's own page: his face and his words open it, and directly beneath them sits the record that backs them, so the person and the proof read as one thing. It refuses both the faceless system page (the old Painted boat) and the poster campaign site where a glossy photo hides the facts.

OWN-WORLD: White ground; deep night-blue (#0d2240) for names, headings and the photo's lower fade; one clear action blue (#2f6fd6) only on things you press; pale blue-grey fields (#eef3f9) for the record; system sans throughout at confident weights (800 for names and big figures, tight tracking), no ornament; hairline 1px rules dividing record rows; 8px corners on buttons, square photos edge to edge; a first-person quote set large in night-blue with his signature line in action blue. Fund: its own palette (not night-blue), same components.

STORY: A reader opens a WhatsApp link, sees Danphil in the village and his name, reads one sentence from him, sees the totals (projects done, EC$ raised, EC$ spent, approved only and labelled), taps into a project's milestone bar, and shares the page back.

FIRST VIEWPORT: Phone 390 wide: full-bleed portrait (about half the screen) with a thin top bar (name left, 44px round menu right) over it; at its foot, on a night-blue fade, the title line, the name at 42px/800 and the slogan; below, the quote at 18px with signature; a ruled three-figure record row; a sticky foot with Share on WhatsApp and See the projects.

FORM: Portrait and record, grounded candidate 1 of 3 (user-chosen, safer register after two re-rolls), seed:f842ee002170af4e.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
