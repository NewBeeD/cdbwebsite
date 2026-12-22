import type { Metadata } from "next";
import { Kweyol, PageFoot } from "@/components/site";
import { KWEYOL } from "@/lib/kweyol";
import { HOME_SOURCES } from "@/lib/last-updated";
import { pageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";

export const metadata: Metadata = pageMetadata({ path: "/" });

/** When the words on this page last changed. Update it when you edit the copy. */
const COPY_UPDATED = "2026-12-21";

// A holding page inside the real frame until the Home page is built (Prompt 3.1).
export default function Home() {
  return (
    <>
      <div className="max-w-prose">
        <p className="text-lg font-semibold text-ink-muted">
          <Kweyol phrase={KWEYOL.greeting} />
        </p>
        <h1 className="mt-2 text-3xl font-bold">{SITE.name}</h1>
        <p className="mt-1 text-lg">{SITE.title}</p>
        <p className="mt-4 text-xl font-semibold">{SITE.slogan}</p>
        <p className="mt-2">{SITE.villagesLine}</p>
        <p className="mt-6">
          This site is being built. Soon it will show every project, the plan, and every dollar
          raised and spent.
        </p>
      </div>
      <PageFoot
        path="/"
        shareText={`${SITE.name}: ${SITE.slogan}`}
        sources={HOME_SOURCES}
        contentUpdated={COPY_UPDATED}
      />
    </>
  );
}
