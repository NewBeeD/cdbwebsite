import type { Metadata } from "next";
import {
  GetInvolved,
  HomeHero,
  HomeMoney,
  HomeProjects,
  LatestUpdate,
  NextEvent,
  WhyThisSite,
} from "@/components/home";
import { PageFoot } from "@/components/site";
import { HOME_SOURCES } from "@/lib/last-updated";
import { pageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";

export const metadata: Metadata = pageMetadata({ path: "/" });

/** When the words on this page last changed. Update it when you edit the copy. */
const COPY_UPDATED = "2026-12-21";

/**
 * The home page (plan, section 1). The words are static and show at once; each part that
 * reads the database streams in on its own, so a slow connection still gets the page
 * and one failing part never takes the others down.
 */
export default function Home() {
  return (
    <>
      <div className="space-y-12 sm:space-y-16">
        <HomeHero />
        <HomeProjects />
        <HomeMoney />
        <div className="grid gap-12 md:grid-cols-2 md:gap-8">
          <NextEvent />
          <LatestUpdate />
        </div>
        <WhyThisSite />
        <GetInvolved />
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
