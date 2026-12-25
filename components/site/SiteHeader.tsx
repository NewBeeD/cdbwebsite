import NextLink from "@/components/ui/NextLink";
import { Suspense } from "react";
import { BigTextToggle, Band } from "@/components/ui";
import { SITE } from "@/lib/site";
import { NavLinks } from "./MainNav";
import { SiteNav } from "./SiteNav";
import { SiteMenu } from "./SiteMenu";

/**
 * The masthead: a thin night-blue bar with the name and slogan, the Menu (phones) and the
 * big-text toggle, then the menu as tabs on wide screens. Static, so it shows at once;
 * only the "you are here" mark (and, in emergency mode, the Emergency item) streams in.
 */
export function SiteHeader() {
  return (
    <header>
      <Band>
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p>
              <NextLink
                href="/"
                className="display inline-flex min-h-11 items-center text-lg leading-none whitespace-nowrap text-on-night no-underline min-[360px]:text-xl sm:text-3xl"
              >
                {SITE.name}
              </NextLink>
            </p>
            <p className="-mt-1 pb-1 text-sm leading-tight font-semibold text-night-soft">
              {SITE.slogan}
            </p>
          </div>
          <BigTextToggle onNight className="shrink-0" />
          <div className="shrink-0 lg:hidden">
            <SiteMenu>
              <Suspense fallback={<NavLinks layout="panel" pathname={null} />}>
                <SiteNav layout="panel" />
              </Suspense>
            </SiteMenu>
          </div>
        </div>
      </Band>
      <div className="mx-auto hidden max-w-6xl px-4 lg:block">
        <Suspense fallback={<NavLinks layout="tabs" pathname={null} />}>
          <SiteNav layout="tabs" />
        </Suspense>
      </div>
    </header>
  );
}
