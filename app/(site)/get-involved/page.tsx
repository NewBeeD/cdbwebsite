import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Kweyol, PageFoot, PageHeader } from "@/components/site";
import { ButtonLink, Link } from "@/components/ui";
import { GET_INVOLVED_PATH, IDEAS_PATH, REPORT_PATH, VOLUNTEER_PATH } from "@/lib/get-involved";
import { ISSUES_PATH } from "@/lib/issues";
import { KWEYOL } from "@/lib/kweyol";
import { pageMetadata } from "@/lib/metadata";
import { SITE, whatsAppChannelUrl } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Get involved",
  description:
    "Volunteer, give, send an idea or report a problem in Colihaut, Dublanc (including Syndicate) or Bioche.",
  path: GET_INVOLVED_PATH,
});

/** When the words on this page last changed. Update it when you edit the copy. */
const COPY_UPDATED = "2026-12-25";

/**
 * Get involved (plan, section 11): the ways in, each with its own page. Static: no data,
 * so it loads at once on a weak connection.
 */
export default function GetInvolvedPage() {
  const whatsApp = whatsAppChannelUrl();
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Get involved" }]}
        kicker={<Kweyol phrase={KWEYOL.together} />}
        title="Get involved"
        lead={`${SITE.villagesLine} The work goes further with more hands. Here is how to lend yours.`}
      />

      <ol className="flex max-w-3xl flex-col divide-y-2 divide-rule-soft border-y-2 border-rule-soft">
        <Way
          id="volunteer"
          title="Volunteer"
          action={<ButtonLink href={VOLUNTEER_PATH}>Sign up to volunteer</ButtonLink>}
        >
          Building, cooking, coaching, tech, driving or teaching: tell us what you can do and when
          you are free, and we will call you for the next day of work that fits. The list is
          private.
        </Way>
        <Way
          id="donate"
          title="Give to a project"
          action={
            <ButtonLink href="/donate" variant="secondary">
              Donate
            </ButtonLink>
          }
        >
          Money, materials or the loan of a vehicle. Every gift shows on{" "}
          <Link href="/every-dollar">Every Dollar</Link>, named only if you agree.
        </Way>
        <Way
          id="ideas"
          title="What should we fix next?"
          action={
            <ButtonLink href={IDEAS_PATH} variant="secondary">
              Send an idea
            </ButtonLink>
          }
        >
          The ideas box. A road, a playing field, a class for young people: the best ideas come from
          the people who live with the problem.
        </Way>
        <Way
          id="report"
          title="Report a problem"
          action={
            <ButtonLink href={REPORT_PATH} variant="secondary">
              Report a problem
            </ButtonLink>
          }
        >
          A broken road, a light out, a water problem. Add a photo, pick the village and describe
          it. We put it on the public <Link href={ISSUES_PATH}>list of problems reported</Link> and
          take it to the people who can fix it. Your name is never shown.
        </Way>
        {whatsApp ? (
          <Way
            id="whatsapp"
            title="Get the news on WhatsApp"
            action={
              <ButtonLink href={whatsApp} variant="secondary">
                Join the WhatsApp channel
              </ButtonLink>
            }
          >
            News of each project and every day of work, about once a week or two.
          </Way>
        ) : null}
      </ol>

      <PageFoot
        path={GET_INVOLVED_PATH}
        shareText={`Get involved in Colihaut, Dublanc and Bioche: ${SITE.name}`}
        contentUpdated={COPY_UPDATED}
      />
    </>
  );
}

function Way({
  id,
  title,
  action,
  children,
}: {
  id: string;
  title: string;
  action: ReactNode;
  children: ReactNode;
}) {
  return (
    <li id={id} className="flex scroll-mt-4 flex-col gap-3 py-6">
      <h2 className="text-2xl font-bold">{title}</h2>
      <p className="max-w-[60ch] text-pretty">{children}</p>
      <div>{action}</div>
    </li>
  );
}
