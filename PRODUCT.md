# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js (App Router, TypeScript strict), Tailwind CSS with design tokens, Supabase (PostgreSQL, Auth, Storage) with Prisma, hosted on Render as a Node Web Service. Full table in `CLAUDE.md`.

## Users

**Primary: residents of Colihaut Constituency, Dominica.** That means the three villages of Colihaut, Dublanc (including Syndicate) and Bioche. Elders and youths, fishers and farmers. Mostly on cheap Android phones, opening links shared in WhatsApp, often on weak or expensive mobile data. Their jobs:
- See what Danphil promised, what is being done, and how far along each project really is.
- Check where every dollar came from and went.
- Find the next event, and share a page with family on WhatsApp.
- Get involved: volunteer, ask a question about a transaction, report a problem.
- In a storm: find shelters, emergency numbers and road status on a 2G connection.

**Secondary: the diaspora** (US, UK, Canada), on better devices. They follow news from home, check the books, and may donate or "adopt a project". They read amounts in EC$ with a US$ equivalent.

**Admin users** (private side): the admin (Danphil), treasurer, editor, project leads, reviewer and Fund Board members. They enter money, approve entries, tick milestones and post updates, also mostly on phones.

## Product Purpose

A transparency website for **Danphil Daniel, UWP Candidate, Colihaut Constituency**. It shows every project, the manifesto ("The Plan"), and every dollar raised and spent, with honest progress for active projects. Success means steady use and trust: people check it, share it on WhatsApp, and find that it's kept up to date (an update every week, money posted every month), and the online books match the printed sheet on the village notice board.

## Positioning

"Less talk. More service." Its proof sits in its mechanisms, not its claims. Progress bars are calculated from milestones, never typed in. Every expense carries a receipt and a second person's approval. Entries are never edited or deleted, only corrected in the open. Each month is reconciled against the bank statement. Anyone can download the data. Projects that only government can deliver are labelled **Advocating** and show the actions taken, not a fake percentage.

## Operating Context

- Links arrive through WhatsApp and Facebook, so link previews matter.
- A one-page monthly summary is printed and posted on village council boards, at shops and in churches, for people without internet. The online and paper versions must match.
- There's a monthly "ask in person" time to look through the receipts folder.
- Hurricane season: an emergency mode with a site-wide banner and a text-only emergency page.

## Capabilities and Constraints

- Two identities: (a) Danphil's political site and (b) the **Constituency Development Fund**, which must read as independent of any party or government. It has its own name, mark and palette, shares the same components, and will later move to its own site and domain.
- Three money buckets: campaign, fund, restricted. Append-only ledger with two-person approval. Full rules in `CLAUDE.md`.
- Project statuses: Idea, Planning, Seeking funds, In progress, Completed, On hold (reason shown), Advocating (action count, no bar).
- Light pages: system fonts or one small variable font at most, few compressed images, no autoplay video. Must be readable at 320px wide.
- A "Last updated" date on every page, and a WhatsApp share button on content pages.
- Light Kwéyòl touches in headings and greetings, always alongside clear English.
- **Open decisions:**
  - Party colours: UWP permission is not confirmed. Use a neutral palette and swap brand colours in through tokens.
  - The Fund's name and mark: not decided. Use "Constituency Development Fund" as the placeholder.
  - Payment provider, donation-policy limits (EC$___), the Fund Board, and the domains.

## Brand Commitments

- Name and title: **Danphil Daniel, UWP Candidate, Colihaut Constituency** (decided December 2026; use it the same way everywhere).
- Slogan: **Less talk. More service.** Secondary line: **Here to serve, not to be served.**
- Personality: practical, honest, warm, local, grounded. Not slick, not corporate, not a typical political poster. A community noticeboard done really well, with ledger-like precision on the money pages.
- Avoid: generic AI-template looks, purple gradients, stock-photo heroes, glassmorphism, anything that looks like a fintech app.
- No attacks on opponents. Records of past government promises need a source and a date.

## Evidence on Hand

- **Exists but not yet in the repo:** real community photos of Danphil and the villages; the manifesto text and PDF. Ask for them when a page needs them.
- **Missing:** a personal logo or wordmark, the Fund name and mark, UWP logo permission, real transactions, receipts, donor consents, events and videos.
- Until real content arrives, use SAMPLE data clearly marked SAMPLE. Never invent facts about Danphil, donors or projects. Never use stock-photo stand-ins as if they were real people.

## Product Principles

1. **Show, don't claim.** Every number has its working shown (milestones, receipts, approvers, reconciliation).
2. **Mistakes stay visible.** Corrections are new, linked entries; nothing is hidden or rewritten.
3. **Built for the weakest connection and the oldest reader**, not the best phone.
4. **The campaign and the Fund never blur**, in data or in look.
5. **A quiet site is worse than none.** Make freshness visible and easy to keep up.

## Accessibility & Inclusion

- WCAG 2.2 AA at minimum. Aim for high contrast throughout.
- A big-text toggle that scales the whole type scale up.
- Touch targets of at least 44px. Simple menus.
- Status is never shown by colour alone (icon + text).
- Progress explanations work on tap, not only on hover.
- Respect prefers-reduced-motion.
- The emergency page works without JavaScript.
