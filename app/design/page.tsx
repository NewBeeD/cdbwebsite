import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { BigTextToggle, Band, SampleTag, StatusBadge } from "@/components/ui";
import { ChevronRightIcon } from "@/components/ui/icons";
import { contrastRatio, minimumFor } from "@/lib/design/contrast";
import { PROJECT_STATUSES } from "@/lib/design/status";
import { brandColours, contrastPairs, feedbackColours, statusColours } from "@/lib/design/tokens";
import { Specimen } from "./specimen";

export const metadata: Metadata = {
  title: "Design system",
  robots: { index: false, follow: false },
};

/** Development only. Set SHOW_DESIGN_PAGE=1 at build time to see it in a production build. */
function designPageEnabled() {
  return process.env.NODE_ENV !== "production" || process.env.SHOW_DESIGN_PAGE === "1";
}

const TYPE_STEPS = ["5xl", "4xl", "3xl", "2xl", "xl", "lg", "base", "sm", "xs"] as const;
const TYPE_CLASS: Record<(typeof TYPE_STEPS)[number], string> = {
  "5xl": "text-5xl",
  "4xl": "text-4xl",
  "3xl": "text-3xl",
  "2xl": "text-2xl",
  xl: "text-xl",
  lg: "text-lg",
  base: "text-base",
  sm: "text-sm",
  xs: "text-xs",
};
const CONTRAST_GROUPS = [
  { name: "Campaign", match: (l: string) => l.startsWith("campaign:") },
  { name: "Fund", match: (l: string) => l.startsWith("fund:") },
  { name: "Shared (status plates, notices)", match: (l: string) => !/^(campaign|fund):/.test(l) },
];
const USE_LABEL = { text: "text", large: "large text", ui: "border, plate or bar" } as const;
const SPACING = [1, 2, 3, 4, 6, 8, 12, 16] as const;
const SPACE_CLASS: Record<(typeof SPACING)[number], string> = {
  1: "w-1",
  2: "w-2",
  3: "w-3",
  4: "w-4",
  6: "w-6",
  8: "w-8",
  12: "w-12",
  16: "w-16",
};

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="mt-14 scroll-mt-4">
      <h2 id={`${id}-h`} className="display text-3xl text-data">
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Swatch({ name, hex }: { name: string; hex: string }) {
  return (
    <li className="flex items-center gap-3">
      <span
        className="size-11 shrink-0 rounded-md border-2 border-rule-soft"
        style={{ background: hex }}
      />
      <span className="min-w-0">
        <span className="block font-semibold">{name}</span>
        <span className="block font-mono text-sm text-ink-muted">{hex}</span>
      </span>
    </li>
  );
}

function TypeScale() {
  return (
    <ul className="space-y-2">
      {TYPE_STEPS.map((s) => (
        <li key={s} className="flex items-baseline gap-3 border-b border-rule-soft pb-2">
          <span className="w-10 shrink-0 font-mono text-xs text-ink-muted">{s}</span>
          <span className={TYPE_CLASS[s]}>
            {s === "5xl" || s === "4xl" || s === "3xl" ? (
              <span className="display">Bon jou, Colihaut</span>
            ) : (
              "Every dollar, every project"
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function DesignPage() {
  if (!designPageEnabled()) notFound();

  const pairs = contrastPairs().map((p) => ({ ...p, ratio: contrastRatio(p.fg, p.bg) }));
  const failures = pairs.filter((p) => p.ratio < minimumFor(p.use)).length;

  return (
    <div className="pb-24">
      <Band
        as="header"
        className="flex flex-wrap items-center justify-between gap-3 px-4 py-4"
      >
        <div>
          <h1 className="display text-4xl leading-none">Design system</h1>
          <p className="mt-1 text-sm text-night-soft">
            Portrait and record. Development only; not shown in production.
          </p>
        </div>
        <BigTextToggle onNight />
      </Band>

      <main className="mx-auto max-w-6xl px-4">
        <p className="mt-6 max-w-[65ch]">
          Every token and component, in the campaign brand and the Fund brand, at normal and big
          text. All content here is <SampleTag />. The Big text button above changes the whole page,
          the same way it will for visitors.
        </p>
        <nav aria-label="On this page" className="mt-4">
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            {[
              ["colour", "Colour"],
              ["contrast", "Contrast"],
              ["type", "Type"],
              ["space", "Space, corners, depth, motion"],
              ["components", "Components"],
              ["big", "Big text"],
            ].map(([id, label]) => (
              <li key={id}>
                <a
                  className="inline-flex min-h-11 items-center text-action underline"
                  href={`#${id}`}
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <Section id="colour" title="Colour">
          <p className="max-w-[65ch] text-ink-muted">
            Light theme only for now. No party colours (no red, green or yellow brand paint) until
            UWP permission is confirmed. Swap brand values in <code>app/globals.css</code> and{" "}
            <code>lib/design/tokens.ts</code>.
          </p>
          <div className="mt-6 grid gap-8 md:grid-cols-2">
            {(["campaign", "fund"] as const).map((b) => (
              <div
                key={b}
                data-brand={b}
                className="rounded-md border-2 border-rule-soft bg-ground p-4 text-ink"
              >
                <h3 className="text-lg font-bold">
                  {b === "campaign" ? "Campaign (Danphil Daniel)" : "Constituency Development Fund"}
                </h3>
                <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                  {Object.entries(brandColours[b]).map(([name, hex]) => (
                    <Swatch key={name} name={name} hex={hex} />
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <h3 className="mt-8 text-lg font-bold">Shared: status marks and notices</h3>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {PROJECT_STATUSES.map((s) => (
              <li key={s} className="flex items-center gap-3">
                <StatusBadge status={s} />
                <span className="font-mono text-sm text-ink-muted">
                  {statusColours[s].mark}, {statusColours[s].plate} plate
                </span>
              </li>
            ))}
            {Object.entries(feedbackColours).map(([name, f]) => (
              <Swatch key={name} name={`notice: ${name}`} hex={f.bg} />
            ))}
          </ul>
        </Section>

        <Section id="contrast" title="Contrast">
          <p className="max-w-[65ch]">
            Calculated from the tokens on every build ({pairs.length} pairs,{" "}
            {failures === 0 ? "all pass" : `${failures} failing`} WCAG AA). Text needs 4.5:1; large
            big figures and borders need 3:1.
          </p>
          <div className="mt-4 space-y-3">
            {CONTRAST_GROUPS.map((g) => {
              const rows = pairs.filter((p) => g.match(p.label));
              const bad = rows.filter((p) => p.ratio < minimumFor(p.use)).length;
              return (
                <details key={g.name} className="group rounded-md border-2 border-rule-soft">
                  <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-3 px-3 font-semibold">
                    <span>
                      {g.name}: {rows.length} pairs, {bad === 0 ? "all pass" : `${bad} failing`}
                    </span>
                    <ChevronRightIcon className="shrink-0 transition-transform duration-[var(--dur-base)] ease-out group-open:rotate-90" />
                  </summary>
                  <ul className="divide-y divide-rule-soft border-t border-rule-soft">
                    {rows.map((p) => (
                      <li key={p.label} className="px-3 py-2">
                        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                          <span
                            className="inline-block rounded-sm px-2 py-0.5 font-semibold"
                            style={{ color: p.fg, background: p.bg, border: `2px solid ${p.fg}` }}
                          >
                            Aa 12,400
                          </span>
                          <span className="font-semibold tabular-nums">
                            {p.ratio.toFixed(2)}:1 {p.ratio >= minimumFor(p.use) ? "Pass" : "FAIL"}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-ink-muted">
                          {p.label.replace(/^(campaign|fund): /, "")} ({USE_LABEL[p.use]}, needs{" "}
                          {minimumFor(p.use)}:1)
                        </p>
                      </li>
                    ))}
                  </ul>
                </details>
              );
            })}
          </div>
        </Section>

        <Section id="type" title="Type">
          <p className="max-w-[65ch] text-ink-muted">
            Body: the phone&apos;s own system font, 17px. Display: Schibsted Grotesk 800, only for
            names, page and section titles, and big figures. Big text multiplies every step by 1.25.
          </p>
          <div className="mt-6 grid gap-8 lg:grid-cols-2">
            <div>
              <h3 className="mb-3 font-bold">Normal</h3>
              <TypeScale />
            </div>
            <div data-text="big">
              <h3 className="mb-3 font-bold">Big text</h3>
              <TypeScale />
            </div>
          </div>
        </Section>

        <Section id="space" title="Space, corners, depth, motion">
          <h3 className="font-bold">Spacing: one 4px module (bands and stripes too)</h3>
          <ul className="mt-3 space-y-2">
            {SPACING.map((n) => (
              <li key={n} className="flex items-center gap-3">
                <span className="w-24 font-mono text-sm text-ink-muted">
                  {n} = {n * 4}px
                </span>
                <span className={`h-4 bg-data ${SPACE_CLASS[n]}`} />
              </li>
            ))}
          </ul>
          <div className="mt-8 grid gap-6 sm:grid-cols-3">
            {[
              ["rounded-sm", "sm: 4px (tags, status plates)"],
              ["rounded-md", "md: 8px (buttons, cards, fields)"],
              ["rounded-full", "full: pills (chips, toggles, progress tracks)"],
            ].map(([cls, label]) => (
              <div key={cls} className="flex items-center gap-3">
                <span className={`size-14 border-2 border-data bg-track ${cls}`} />
                <span className="text-sm">{label}</span>
              </div>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-6">
            <div className="rounded-md bg-ground p-4 shadow-lift">
              <p className="font-semibold">shadow-lift</p>
              <p className="text-sm text-ink-muted">
                Only for things that float: sticky bars, open menus.
              </p>
            </div>
            <p className="max-w-[45ch] text-sm text-ink-muted">
              Motion: 150ms, 200ms or 250ms, exponential ease-out, and only to show a change of
              state (a tab, an opened explanation). With reduced motion turned on in the phone,
              every duration drops to zero.
            </p>
          </div>
        </Section>

        <Section id="components" title="Components">
          <div className="grid gap-8 lg:grid-cols-2">
            <div
              data-brand="campaign"
              className="overflow-hidden rounded-md border-2 border-rule-soft bg-ground pb-6 text-ink"
            >
              <Specimen brandName="Danphil Daniel" tagline="Less talk. More service." />
            </div>
            <div
              data-brand="fund"
              className="overflow-hidden rounded-md border-2 border-rule-soft bg-ground pb-6 text-ink"
            >
              <Specimen
                brandName="Constituency Development Fund"
                tagline="Independent of any party or government"
              />
            </div>
          </div>
        </Section>

        <Section id="big" title="Big text">
          <p className="max-w-[65ch] text-ink-muted">
            The same components with the whole type scale stepped up by 1.25. Touch targets stay at
            least 44px.
          </p>
          <div className="mt-6 grid gap-8 lg:grid-cols-2">
            <div
              data-brand="campaign"
              data-text="big"
              className="overflow-hidden rounded-md border-2 border-rule-soft bg-ground pb-6 text-base text-ink"
            >
              <Specimen brandName="Danphil Daniel" tagline="Less talk. More service." />
            </div>
            <div
              data-brand="fund"
              data-text="big"
              className="overflow-hidden rounded-md border-2 border-rule-soft bg-ground pb-6 text-base text-ink"
            >
              <Specimen
                brandName="Constituency Development Fund"
                tagline="Independent of any party or government"
              />
            </div>
          </div>
        </Section>
      </main>
    </div>
  );
}
