import { connection } from "next/server";
import { Suspense } from "react";
import { Confirm } from "@/components/content/Marks";
import { Kweyol } from "@/components/site";
import { ButtonLink, SampleTag, Tag } from "@/components/ui";
import { CameraIcon, ChevronRightIcon } from "@/components/ui/icons";
import NextLink from "@/components/ui/NextLink";
import { getHomeMoney } from "@/lib/home.server";
import { KWEYOL } from "@/lib/kweyol";
import { formatEcCents, spokenEcCents } from "@/lib/money";
import { SITE } from "@/lib/site";

/**
 * The portrait on the home page: a compressed photo of Danphil out in the community
 * (never a studio shot), with alt text naming the place and what is happening.
 * TODO: set it once a photo with consent for everyone in it is chosen. Put the files in
 * public/photos/ as WebP at 480 and 960 px wide (under 100 KB each) and fill this in.
 */
const PORTRAIT: { src480: string; src960: string; alt: string } | null = null;

/**
 * Danphil first: his photo, his name and the slogan on the night-blue foot of the photo,
 * then a short note from him and, straight under it, the record that backs it (projects
 * done, raised, spent). On wide screens the photo takes the left side and the words sit
 * beside it (one set of elements, placed by the grid).
 */
export function HomeHero() {
  const photo = PORTRAIT !== null;
  return (
    <section
      aria-labelledby="hero-title"
      className={
        photo
          ? "-mx-4 -mt-6 grid md:mx-0 md:mt-0 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:grid-rows-[1fr_auto] md:gap-x-10"
          : "-mx-4 -mt-6 grid md:mx-0 md:mt-0 md:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] md:grid-rows-[1fr_auto] md:gap-x-10"
      }
    >
      <div
        className={
          photo
            ? "relative col-start-1 row-start-1 aspect-square max-h-[34rem] w-full overflow-hidden bg-night sm:aspect-[4/3] md:row-span-2 md:aspect-[4/5] md:max-h-[40rem]"
            : "relative col-start-1 row-start-1 aspect-[5/4] w-full overflow-hidden bg-night sm:aspect-[2/1] md:row-span-2 md:aspect-auto md:min-h-80"
        }
      >
        {PORTRAIT ? (
          // Pre-sized WebP copies (like every public photo here), so no image optimiser is needed.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={PORTRAIT.src960}
            srcSet={`${PORTRAIT.src480} 480w, ${PORTRAIT.src960} 960w`}
            sizes="(min-width: 768px) 58vw, 100vw"
            alt={PORTRAIT.alt}
            fetchPriority="high"
            className="absolute inset-0 size-full object-cover"
          />
        ) : (
          <PortraitToDo />
        )}
      </div>

      {/* Phone: on the photo's night-blue fade, readable over any photo. Wide: beside it. */}
      <div className="z-10 col-start-1 row-start-1 self-end bg-linear-to-b from-transparent via-night/85 to-night px-4 pt-12 pb-5 text-on-night md:col-start-2 md:bg-none md:px-0 md:pt-0 md:pb-0 md:text-night">
        <h1
          id="hero-title"
          className="display text-3xl leading-[0.95] min-[400px]:text-4xl md:text-5xl"
        >
          {SITE.name}
        </h1>
        <p className="mt-2 text-sm font-semibold text-night-soft md:text-ink-muted">{SITE.title}</p>
        <p className="display mt-2 text-2xl leading-tight md:mt-4 md:text-3xl">{SITE.slogan}</p>
      </div>

      <div className="px-4 pt-4 md:col-start-2 md:row-start-2 md:mt-6 md:border-t md:border-rule-soft md:px-0">
        <blockquote className="max-w-[40ch]">
          <p className="font-semibold text-ink-muted">
            <Kweyol phrase={KWEYOL.greeting} />
          </p>
          {/* Danphil's own wording is still to be agreed: marked until he confirms it. */}
          <p className="mt-1 text-lg leading-snug font-semibold text-pretty text-night md:text-xl">
            <Confirm>
              &ldquo;I&rsquo;m here to serve, not to be served. Every project and every dollar is on
              this site for you to check.&rdquo;
            </Confirm>
          </p>
          <footer className="mt-1.5 text-sm font-semibold text-ink-muted">Danphil</footer>
        </blockquote>
        {/* Holds the row's place (no copy of its markup: every byte counts on slow data). */}
        <Suspense fallback={<div className="mt-4 h-28 rounded-md bg-ground-2" />}>
          <HeroRecord />
        </Suspense>
        <ButtonLink href="/projects" className="mt-3 max-sm:w-full">
          See the projects
        </ButtonLink>
      </div>
    </section>
  );
}

/** The record row: three figures in the pale field, ruled, linking to Every Dollar. */
async function HeroRecord() {
  await connection();
  let money;
  try {
    money = await getHomeMoney();
  } catch (error) {
    console.error("Home: could not load the record row", error);
    return <RecordFrame />;
  }
  return (
    <RecordFrame
      sample={money.hasSample || money.projectsDoneSample}
      figures={[
        { label: "Projects done", value: String(money.projectsDone) },
        {
          label: "Raised",
          value: formatEcCents(money.raisedCents, { whole: true }).replace("EC$", ""),
          spoken: spokenEcCents(money.raisedCents),
        },
        {
          label: "Spent",
          value: formatEcCents(money.spentCents, { whole: true }).replace("EC$", ""),
          spoken: spokenEcCents(money.spentCents),
        },
      ]}
    />
  );
}

type Figure = { label: string; value: string; spoken?: string };

function RecordFrame({ figures, sample = false }: { figures?: Figure[]; sample?: boolean }) {
  const shown: Figure[] = figures ?? [
    { label: "Projects done", value: "…" },
    { label: "Raised", value: "…" },
    { label: "Spent", value: "…" },
  ];
  return (
    <NextLink
      href="/every-dollar"
      className="group mt-4 block rounded-md bg-ground-2 text-ink no-underline hover:bg-track"
    >
      <dl className="grid grid-cols-3 divide-x divide-rule-soft">
        {shown.map((f) => (
          <div key={f.label} className="min-w-0 px-2.5 py-2 sm:px-3 sm:py-2.5">
            <dt className="text-xs font-semibold text-ink-muted">{f.label}</dt>
            <dd className="display text-xl leading-tight whitespace-nowrap text-data sm:text-2xl">
              {f.spoken ? (
                <>
                  <span aria-hidden="true">{f.value}</span>
                  <span className="sr-only">{f.spoken}</span>
                </>
              ) : (
                f.value
              )}
            </dd>
          </div>
        ))}
      </dl>
      <p className="flex items-center justify-between gap-2 border-t border-rule-soft px-2.5 py-1.5 text-xs text-ink-muted sm:px-3 sm:py-2">
        <span className="inline-flex flex-wrap items-center gap-1.5">
          {sample ? <SampleTag /> : null}
          EC$, to the nearest dollar. Approved entries only.
        </span>
        <span className="inline-flex shrink-0 items-center font-semibold text-action underline group-hover:text-action-hover">
          Every dollar
          <ChevronRightIcon size={16} />
        </span>
      </p>
    </NextLink>
  );
}

/** Until the real photo is chosen: an honest frame, never a stock picture. */
function PortraitToDo() {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 px-6 pb-32 text-center text-night-soft md:pb-0">
      <CameraIcon size={28} />
      <p className="max-w-[28ch] text-sm">
        <Tag className="mb-1 border-night-soft">To do</Tag>
        <span className="block max-[359px]:sr-only">
          A photo of {SITE.name} in the community goes here.
        </span>
      </p>
    </div>
  );
}
