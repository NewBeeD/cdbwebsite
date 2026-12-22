import {
  ActionTally,
  Banner,
  Breadcrumbs,
  Button,
  ButtonLink,
  Card,
  DateStamp,
  EmptyState,
  FilterChips,
  Link,
  MoneyAmount,
  PaintedBand,
  ProgressBar,
  RegCode,
  SampleTag,
  ShareOnWhatsApp,
  StickyFoot,
  StatusBadge,
  Table,
  Tabs,
} from "@/components/ui";
import { MenuIcon } from "@/components/ui/icons";
import { PROJECT_STATUSES, STATUS_MEANINGS } from "@/lib/design/status";
import type { ReactNode } from "react";
import type { Milestone } from "@/lib/progress";

/* SAMPLE content only. Milestone names come from the plan's Bioche example. */
const COURT: Milestone[] = [
  { title: "Fencing done", done: true, doneOn: "2026-11-08T12:00:00Z" },
  {
    title: "Floor repaired (community day of service)",
    done: true,
    doneOn: "2026-11-29T12:00:00Z",
  },
  { title: "Hoops and nets", done: true, doneOn: "2026-12-12T12:00:00Z" },
  { title: "Lights", done: false },
  { title: "Official opening", done: false },
];

const COURT_WEIGHTED: Milestone[] = [
  { title: "Fencing done", done: true, weight: 30 },
  { title: "Floor repaired", done: false, weight: 40 },
  { title: "Hoops and nets", done: false, weight: 10 },
  { title: "Lights", done: false, weight: 15 },
  { title: "Official opening", done: false, weight: 5 },
];

const ACTIONS = [
  {
    title: "SAMPLE: Letter to the electricity company asking for a line survey",
    date: "2026-09-14T12:00:00Z",
  },
  { title: "SAMPLE: Meeting with residents of Syndicate", date: "2026-10-20T12:00:00Z" },
  { title: "SAMPLE: Follow-up letter, copied to the ministry", date: "2026-12-02T12:00:00Z" },
];

type Row = { id: string; date: string; what: string; bucket: string; cents: number };
const ROWS: Row[] = [
  {
    id: "t1",
    date: "2 Dec",
    what: "SAMPLE: Cement, 30 bags",
    bucket: "Restricted: BIO\u201101",
    cents: -114_000,
  },
  { id: "t2", date: "5 Dec", what: "SAMPLE: Anonymous donor", bucket: "Campaign", cents: 50_000 },
  {
    id: "t3",
    date: "9 Dec",
    what: "SAMPLE: Hoops and nets, Roseau hardware",
    bucket: "Restricted: BIO\u201101",
    cents: -86_550,
  },
];

const NOW = "2026-12-21T12:00:00Z";

function Sub({ children }: { children: ReactNode }) {
  return <h3 className="mt-10 mb-3 border-b-2 border-ink pb-1 text-lg font-bold">{children}</h3>;
}

/** Every component, with SAMPLE content, in whatever brand and text size wraps it. */
export function Specimen({ brandName, tagline }: { brandName: string; tagline: string }) {
  return (
    <div className="space-y-2">
      <PaintedBand as="header" className="flex items-center justify-between gap-3">
        <div>
          <p className="paint text-3xl leading-none">{brandName}</p>
          <p className="paint mt-1 text-base text-stripe">{tagline}</p>
        </div>
        <button
          type="button"
          aria-label="Menu (SAMPLE, not wired up)"
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-md border-2 border-on-hull text-on-hull"
        >
          <MenuIcon size={22} />
        </button>
      </PaintedBand>

      <div className="px-4 pt-3">
        {/* The project head: its own block, so the sticky foot stays with it. */}
        <div>
          <Breadcrumbs
            items={[
              { label: "Home", href: "/design" },
              { label: "Projects", href: "/design" },
              { label: "Bioche" },
            ]}
          />
          <div className="mt-3">
            <RegCode code="BIO-01" place="Bioche" />
          </div>
          <h2 className="mt-3 text-2xl font-bold">
            Basketball court rehab <SampleTag />
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            <StatusBadge status="in-progress" />
          </div>
          <div className="mt-5">
            <ProgressBar
              milestones={COURT}
              label="Progress on the Bioche basketball court (SAMPLE)"
            />
          </div>
          <div className="mt-5 grid grid-cols-2 rounded-sm border-2 border-ink">
            <MoneyAmount className="p-3" label="Raised" cents={1_240_000} showUsd />
            <MoneyAmount
              className="border-l-2 border-ink p-3"
              label="Spent"
              cents={918_000}
              showUsd
            />
          </div>
          <p className="mt-4 max-w-[65ch]">
            Bon jou, Bioche. <span className="text-ink-muted">(Good day.)</span> SAMPLE text: the
            fence is up and the floor was repaired on a community day of service. Next come the
            lights.
          </p>
          <StickyFoot className="mt-4">
            <DateStamp updated="2026-12-14T12:00:00Z" now={NOW} />
            <ShareOnWhatsApp
              size="sm"
              url="https://example.org/projects/bio-01"
              text="SAMPLE: Bioche basketball court"
            />
          </StickyFoot>
        </div>

        <Sub>Status marks (all seven)</Sub>
        <ul className="space-y-3">
          {PROJECT_STATUSES.map((s) => (
            <li key={s} className="flex flex-col items-start gap-1">
              <StatusBadge
                status={s}
                reason={s === "on-hold" ? "waiting for land title (SAMPLE)" : undefined}
              />
              <span className="text-sm text-ink-muted">{STATUS_MEANINGS[s]}</span>
            </li>
          ))}
        </ul>

        <Sub>Progress: weighted, small, empty, and advocating</Sub>
        <ProgressBar milestones={COURT_WEIGHTED} label="Weighted SAMPLE progress" />
        <div className="mt-4">
          <ProgressBar milestones={COURT} size="sm" label="Small SAMPLE progress" />
        </div>
        <div className="mt-4">
          <ProgressBar milestones={[]} size="sm" label="SAMPLE project with no milestones yet" />
        </div>
        <div className="mt-6">
          <StatusBadge status="advocating" />
          <p className="mt-2 font-semibold">
            Syndicate electricity <SampleTag />
          </p>
          <ActionTally className="mt-2" actions={ACTIONS} />
        </div>

        <Sub>Buttons and links</Sub>
        <div className="flex flex-wrap gap-3">
          <Button>Volunteer</Button>
          <Button variant="secondary">Ask about this entry</Button>
          <Button variant="quiet">See all receipts</Button>
        </div>
        <div className="mt-3 flex flex-wrap gap-3">
          <Button size="sm">Small</Button>
          <Button loading>Saving</Button>
          <Button disabled>Not available</Button>
          <ButtonLink href="/design" variant="secondary" size="sm">
            A link styled as a button
          </ButtonLink>
        </div>
        <p className="mt-4">
          Read <Link href="/design">the full plan</Link>, or the{" "}
          <Link href="https://example.org" external>
            Eastern Caribbean Central Bank
          </Link>{" "}
          page on the EC$ peg.
        </p>

        <Sub>Tabs and filter chips</Sub>
        <Tabs
          label="Money buckets (SAMPLE)"
          items={[
            { href: "/design?b=all", label: "All", count: 15 },
            { href: "/design?b=campaign", label: "Campaign", current: true, count: 7 },
            { href: "/design?b=fund", label: "Fund", count: 5 },
            { href: "/design?b=restricted", label: "Restricted", count: 3 },
          ]}
        />
        <FilterChips
          className="mt-5"
          label="Village"
          chips={[
            { href: "/design?v=all", label: "All villages" },
            { href: "/design?v=colihaut", label: "Colihaut", count: 4 },
            { href: "/design?v=dublanc", label: "Dublanc and Syndicate", count: 3, selected: true },
            { href: "/design?v=bioche", label: "Bioche", count: 2 },
          ]}
        />

        <Sub>Table (stacks into cards when narrow)</Sub>
        <Table<Row>
          caption="SAMPLE transactions, December"
          rows={ROWS}
          rowKey={(r) => r.id}
          columns={[
            { key: "date", header: "Date", render: (r) => r.date },
            { key: "what", header: "What", render: (r) => r.what },
            { key: "bucket", header: "Bucket", render: (r) => r.bucket },
            {
              key: "amount",
              header: "Amount",
              numeric: true,
              render: (r) => <MoneyAmount cents={r.cents} />,
            },
          ]}
        />

        <Sub>Cards</Sub>
        <div className="grid gap-3 sm:grid-cols-2">
          <Card code={<RegCode code="DUB-02" place="Dublanc" size="sm" />}>
            <p className="font-bold">
              Gas station for fishers <SampleTag />
            </p>
            <div className="mt-2">
              <StatusBadge status="seeking-funds" />
            </div>
          </Card>
          <Card tone="ground-2">
            <p className="font-bold">A card on the second ground</p>
            <p className="mt-1 text-ink-muted">
              Used for grouped facts. Cards never sit inside cards.
            </p>
          </Card>
        </div>

        <Sub>Banners</Sub>
        <div className="space-y-3">
          <Banner title="Money for November is posted">
            SAMPLE: 12 entries, reconciled with the bank statement.
          </Banner>
          <Banner variant="success" title="Thank you, your question was sent">
            SAMPLE: the treasurer replies within a week.
          </Banner>
          <Banner variant="warning" title="This project is waiting on a permit">
            SAMPLE: we expect news in January.
          </Banner>
          <Banner variant="error" title="That file is too large">
            Choose a photo under 5 MB, or take a new one.
          </Banner>
        </div>
        <Banner
          className="-mx-4 mt-4"
          variant="emergency"
          title="Storm warning"
          action={<Link href="/design">Shelters, numbers and road status</Link>}
        >
          SAMPLE: Shelters are open at the Colihaut and Dublanc schools.
        </Banner>

        <Sub>Date stamps (fresh, quiet, weathered)</Sub>
        <div className="flex flex-col items-start gap-3">
          <DateStamp updated="2026-12-18T12:00:00Z" now={NOW} />
          <DateStamp updated="2026-11-26T12:00:00Z" now={NOW} />
          <DateStamp updated="2026-09-30T12:00:00Z" now={NOW} />
        </div>

        <Sub>Empty state</Sub>
        <EmptyState
          title="No events planned yet"
          action={<Button variant="secondary">Suggest an event</Button>}
        >
          Events appear here as soon as they are set, with the place and time. You can also follow
          the WhatsApp channel.
        </EmptyState>
      </div>
    </div>
  );
}
