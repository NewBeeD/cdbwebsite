import { Kweyol } from "@/components/site";
import { Tag } from "@/components/ui";
import { CameraIcon } from "@/components/ui/icons";
import { KWEYOL } from "@/lib/kweyol";
import { SITE } from "@/lib/site";

/**
 * Who is this and what is he doing, in five seconds: the greeting, the slogan, the
 * villages line, and a photo of Danphil out in the community (never a studio portrait).
 */
export function HomeHero() {
  return (
    <section
      aria-labelledby="hero-title"
      className="grid items-center gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-8"
    >
      <div>
        <p className="text-lg font-semibold text-ink-muted">
          <Kweyol phrase={KWEYOL.greeting} />
        </p>
        <h1 id="hero-title" className="mt-1 text-4xl leading-[1.05] font-bold text-balance">
          {SITE.slogan}
        </h1>
        <p className="mt-3 max-w-[40ch] text-xl text-pretty">{SITE.villagesLine}</p>
        <p className="mt-2 text-ink-muted">{SITE.secondaryLine}</p>
      </div>
      <CommunityPhoto />
    </section>
  );
}

/**
 * TODO: replace with a real, compressed photo of Danphil at work in the community
 * (next/image, under 100 KB, with alt text naming the place and what is happening),
 * once a photo with consent for everyone in it is chosen. Until then an honest frame.
 */
function CommunityPhoto() {
  return (
    <figure className="flex aspect-[16/9] flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed border-rule bg-ground-2 p-4 text-center text-ink-muted">
      <CameraIcon size={32} />
      <figcaption className="max-w-[32ch] text-sm">
        <Tag className="mb-1">To do</Tag>
        <span className="block">A photo of {SITE.name} at work in the community goes here.</span>
      </figcaption>
    </figure>
  );
}
