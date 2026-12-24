import NextLink from "@/components/ui/NextLink";
import { Suspense } from "react";
import { BigTextToggle, PaintedBand } from "@/components/ui";
import { SITE } from "@/lib/site";
import { NavLinks } from "./MainNav";
import { SiteNav } from "./SiteNav";
import { SiteMenu } from "./SiteMenu";

/**
 * The masthead: the painted band with the name and slogan, the Menu (phones) and the
 * big-text toggle, then the menu as tabs on wide screens. Static, so it shows at once;
 * only the "you are here" mark (and, in emergency mode, the Emergency item) streams in.
 */
export function SiteHeader() {
  return (
    <header>
      <PaintedBand>
        <div className="mx-auto grid max-w-6xl grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5">
          <p className="col-start-1 row-start-1 min-w-0">
            <NextLink
              href="/"
              className="paint inline-flex min-h-11 items-center text-2xl leading-none text-on-hull no-underline sm:text-3xl"
            >
              {SITE.name}
            </NextLink>
          </p>
          <p className="paint col-start-1 row-start-2 text-base leading-tight text-stripe">
            {SITE.slogan}
          </p>
          <div className="col-start-2 row-start-1 justify-self-end lg:hidden">
            <SiteMenu>
              <Suspense fallback={<NavLinks layout="panel" pathname={null} />}>
                <SiteNav layout="panel" />
              </Suspense>
            </SiteMenu>
          </div>
          <BigTextToggle
            onHull
            className="col-start-2 row-start-2 justify-self-end lg:row-span-2 lg:row-start-1"
          />
        </div>
      </PaintedBand>
      <div className="mx-auto hidden max-w-6xl px-4 lg:block">
        <Suspense fallback={<NavLinks layout="tabs" pathname={null} />}>
          <SiteNav layout="tabs" />
        </Suspense>
      </div>
    </header>
  );
}
