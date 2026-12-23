import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { DateStamp, ShareOnWhatsApp, StickyFoot } from "@/components/ui";
import { ClockIcon } from "@/components/ui/icons";
import { toDate } from "@/lib/dates";
import { newestDate, type PageDataSource } from "@/lib/last-updated";
import { getLatestChange } from "@/lib/last-updated.server";
import { absoluteUrl } from "@/lib/site";

type PageFootProps = {
  /** This page's path, for the share link, e.g. "/projects/bioche-court". */
  path: string;
  /** The words before the link in the WhatsApp message, usually the page title. */
  shareText: string;
  /** The database data this page shows; its newest public change dates the page. */
  sources?: readonly PageDataSource[];
  /**
   * When this page's own written words last changed (copy in code or MDX frontmatter).
   * Update it whenever you edit the page's text.
   */
  contentUpdated: Date | string;
};

/**
 * The end of every content page: "Last updated" (from the newest change to the page's
 * data) and Share on WhatsApp. Sticks to the bottom of the screen on a phone while the
 * page's content is in view; on wide screens it sits at the end of the content.
 * Must be the last child of the page's <main> (which has px-4).
 */
export function PageFoot(props: PageFootProps) {
  return (
    <Suspense
      fallback={
        <FootFrame path={props.path} shareText={props.shareText}>
          <p className="inline-flex items-center gap-1.5 text-sm text-ink-muted">
            <ClockIcon size={16} className="shrink-0" />
            <span>Last updated …</span>
          </p>
        </FootFrame>
      }
    >
      <DatedFoot {...props} />
    </Suspense>
  );
}

async function DatedFoot({ path, shareText, sources, contentUpdated }: PageFootProps) {
  await connection();
  let fromData: Date | null = null;
  if (sources && sources.length > 0) {
    try {
      fromData = await getLatestChange(sources);
    } catch (error) {
      // Without the database the page still has an honest date: its own copy's.
      console.error("PageFoot: could not read the latest change", error);
    }
  }
  const updated = newestDate(fromData, toDate(contentUpdated)) ?? toDate(contentUpdated);
  return (
    <FootFrame path={path} shareText={shareText}>
      <DateStamp updated={updated} now={new Date()} />
    </FootFrame>
  );
}

function FootFrame({
  path,
  shareText,
  children,
}: {
  path: string;
  shareText: string;
  children: ReactNode;
}) {
  return (
    <StickyFoot className="mt-10 lg:static lg:mx-0 lg:border-t-2 lg:px-0 lg:shadow-none">
      {children}
      <ShareOnWhatsApp
        url={absoluteUrl(path)}
        text={shareText}
        size="sm"
        compact
        className="shrink-0"
      />
    </StickyFoot>
  );
}
