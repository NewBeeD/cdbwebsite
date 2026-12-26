// SAMPLE data seed. Every record here is labelled SAMPLE (is_sample = true and/or "SAMPLE" in
// its text). Amounts, people, dates and donors are made up for testing the site, not real facts.
//
// Money entries are append-only, even for sample data, so this seed runs once per database.
// To start again on a dev database: `npx prisma migrate reset` (never on production).

import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../lib/generated/prisma/client";
import { bookBalanceCents, monthEnd, type LedgerEntry } from "../lib/ledger";

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) throw new Error("Set DATABASE_URL (or DIRECT_URL) in .env first.");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

type Tx = Prisma.TransactionClient;

/** Run as a sample staff user, so the audit log records who did it. */
function as<T>(userId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return prisma.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT set_config('app.user_id', ${userId}, true)`;
      return fn(tx);
    },
    { timeout: 60_000 },
  );
}

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const daysFromNow = (n: number, hourUtc: number) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + n);
  d.setUTCHours(hourUtc, 0, 0, 0);
  return d;
};

// Fixed ids so sample users are easy to recognise. They are not Supabase Auth logins.
const U = {
  admin: "5a3b1e00-0000-4000-8000-000000000001",
  treasurer: "5a3b1e00-0000-4000-8000-000000000002",
  reviewer: "5a3b1e00-0000-4000-8000-000000000003",
  board: "5a3b1e00-0000-4000-8000-000000000004",
  editor: "5a3b1e00-0000-4000-8000-000000000005",
} as const;

async function main() {
  const already = await prisma.transaction.count();
  if (already > 0) {
    console.log(
      `This database already has ${already} money entries. Money is append-only, so the seed ` +
        "won't add more. On a dev database, run `npx prisma migrate reset` to start again.",
    );
    return;
  }

  // --- Staff (SAMPLE) -------------------------------------------------------
  await prisma.user.createMany({
    data: [
      { id: U.admin, email: "admin@sample.invalid", displayName: "SAMPLE Admin", roles: ["admin"] },
      {
        id: U.treasurer,
        email: "treasurer@sample.invalid",
        displayName: "SAMPLE Treasurer",
        roles: ["treasurer"],
      },
      {
        id: U.reviewer,
        email: "reviewer@sample.invalid",
        displayName: "SAMPLE Reviewer",
        roles: ["reviewer"],
      },
      {
        id: U.board,
        email: "board@sample.invalid",
        displayName: "SAMPLE Fund board member",
        roles: ["board_member"],
      },
      {
        id: U.editor,
        email: "editor@sample.invalid",
        displayName: "SAMPLE Editor",
        roles: ["editor", "project_lead"],
      },
    ],
  });

  // --- Projects --------------------------------------------------------------
  const { court, fundSetup, gasStation, electricity } = await as(U.admin, async (tx) => {
    const court = await tx.project.create({
      data: {
        slug: "bioche-basketball-court",
        name: "Bioche basketball court rehab",
        villages: ["bioche"],
        planSlug: "youth-and-sport",
        status: "in_progress",
        summary: "SAMPLE text. Bring the Bioche court back into use for youths and the community.",
        problem: "SAMPLE text. The fence, floor, hoops and lights are worn out.",
        beneficiaries: "TODO-CONFIRM: number of youths who use the court",
        budgetCents: 1_250_000,
        bucket: "restricted",
        startOn: day("2026-09-01"),
        expectedFinishOn: day("2027-03-31"),
        leadId: U.editor,
        isSample: true,
        milestones: {
          create: [
            { position: 0, title: "Fencing done", done: true, doneOn: day("2026-09-26") },
            { position: 1, title: "Floor repaired (community day of service)" },
            { position: 2, title: "Hoops and nets" },
            { position: 3, title: "Lights" },
            { position: 4, title: "Official opening" },
          ],
        },
        partners: {
          create: [
            {
              position: 0,
              name: "SAMPLE Bioche Sports Club",
              kind: "other",
              contribution: "SAMPLE text. Organising the day of service.",
              isSample: true,
            },
            {
              position: 1,
              name: "SAMPLE Hardware Supplier",
              kind: "business",
              contribution: "SAMPLE text. Fencing wire at cost.",
              isSample: true,
            },
          ],
        },
        volunteerDays: {
          create: [
            {
              workedOn: day("2026-09-19"),
              peopleCount: 9,
              hours: 36,
              activity: "SAMPLE text. Cleared the old fence and dug post holes.",
              isSample: true,
            },
            {
              workedOn: day("2026-09-26"),
              peopleCount: 7,
              hours: 28,
              activity: "SAMPLE text. Put up the new fence.",
              isSample: true,
            },
          ],
        },
        problems: {
          create: [
            {
              notedOn: day("2026-10-05"),
              summary: "SAMPLE text. The floor needs more cement than first costed.",
              impact: "SAMPLE text. Floor work waits until the extra money is raised.",
              isSample: true,
            },
            {
              notedOn: day("2026-09-12"),
              summary: "SAMPLE text. Fence posts arrived a week late.",
              resolvedOn: day("2026-09-19"),
              resolution: "SAMPLE text. Arrived, and the fence went up the next weekend.",
              isSample: true,
            },
          ],
        },
      },
    });

    const fundSetup = await tx.project.create({
      data: {
        slug: "set-up-the-constituency-development-fund",
        name: "Set up the Constituency Development Fund",
        villages: ["colihaut", "dublanc", "bioche"],
        planSlug: "constituency-development-fund",
        status: "planning",
        summary:
          "SAMPLE text. An independent Fund, with its own board, bank account and books, run " +
          "for the whole constituency.",
        bucket: "fund",
        startOn: day("2026-10-01"),
        isSample: true,
        milestones: {
          create: [
            { position: 0, title: "Constitution drafted", done: true, doneOn: day("2026-11-10") },
            { position: 1, title: "Board members appointed" },
            { position: 2, title: "Bank account opened" },
            { position: 3, title: "Registered" },
          ],
        },
      },
    });

    const gasStation = await tx.project.create({
      data: {
        slug: "dublanc-fishers-gas-station",
        name: "Gas station for fishers in Dublanc",
        villages: ["dublanc"],
        planSlug: "fishing-and-farming",
        status: "seeking_funds",
        summary:
          "SAMPLE text. Fuel close to the bay, so fishers don't lose a day travelling for it.",
        beneficiaries: "TODO-CONFIRM: number of fishers in Dublanc and Bioche",
        budgetCents: 15_000_000,
        bucket: "campaign",
        isSample: true,
        milestones: {
          create: [
            { position: 0, title: "Site agreed", weight: 10 },
            { position: 1, title: "Permits approved", weight: 20 },
            { position: 2, title: "Money raised", weight: 30 },
            { position: 3, title: "Built and open", weight: 40 },
          ],
        },
      },
    });

    const electricity = await tx.project.create({
      data: {
        slug: "syndicate-electricity",
        name: "Electricity for Syndicate",
        villages: ["dublanc"],
        place: "Syndicate",
        planSlug: "roads-water-and-power",
        status: "advocating",
        summary:
          "SAMPLE text. Homes and farms in Syndicate need a power supply. Only government and " +
          "the utility can deliver it, so we press for it and show every step.",
        bucket: "campaign",
        isSample: true,
        advocacyActions: {
          create: [
            {
              takenOn: day("2026-09-15"),
              type: "letter",
              sentTo: "SAMPLE: Ministry responsible for public utilities (TODO-CONFIRM)",
              summary: "SAMPLE text. Letter asking for a survey and a timeline.",
            },
            {
              takenOn: day("2026-10-21"),
              type: "meeting",
              sentTo: "SAMPLE: Utility company district officer (TODO-CONFIRM)",
              summary: "SAMPLE text. Met on site with residents to show where lines are needed.",
              response: "SAMPLE text. Said a survey would be scheduled.",
              responseOn: day("2026-10-21"),
            },
            {
              takenOn: day("2026-12-02"),
              type: "follow_up",
              sentTo: "SAMPLE: Ministry responsible for public utilities (TODO-CONFIRM)",
              summary: "SAMPLE text. Follow-up letter asking for the survey date.",
            },
          ],
        },
      },
    });

    return { court, fundSetup, gasStation, electricity };
  });

  // --- Donors and consent (private) -----------------------------------------
  const donors = await as(U.treasurer, async (tx) => {
    const named = await tx.donor.create({
      data: {
        name: "SAMPLE Diaspora Donor",
        location: "diaspora",
        country: "US",
        isSample: true,
      },
    });
    const anonymous = await tx.donor.create({
      data: {
        name: "SAMPLE Local Donor",
        location: "local",
        country: "DM",
        village: "colihaut",
        isSample: true,
      },
    });
    const club = await tx.donor.create({
      data: {
        name: "SAMPLE Bioche Sports Club",
        location: "local",
        country: "DM",
        village: "bioche",
        isSample: true,
      },
    });
    const hardware = await tx.donor.create({
      data: { name: "SAMPLE Hardware Supplier", location: "local", country: "DM", isSample: true },
    });
    // Only the named donor and the two organisations agreed to be named.
    for (const d of [named, club, hardware]) {
      await tx.consent.create({
        data: {
          purpose: "name",
          subjectName: d.name,
          givenBy: d.name,
          donorId: d.id,
          givenOn: day("2026-09-01"),
          notes: "SAMPLE consent record.",
          recordedById: U.treasurer,
        },
      });
    }
    return { named, anonymous, club, hardware };
  });

  // --- Volunteer thank-you by name (only with a name consent) ---------------
  await as(U.editor, async (tx) => {
    const consent = await tx.consent.create({
      data: {
        purpose: "name",
        subjectName: "SAMPLE Volunteer Name",
        givenBy: "SAMPLE Volunteer Name",
        givenOn: day("2026-09-26"),
        notes: "SAMPLE consent record: happy to be thanked by name on the court page.",
        recordedById: U.editor,
      },
    });
    await tx.volunteerThanks.create({
      data: { projectId: court.id, consentId: consent.id, note: "SAMPLE text. Both fence days." },
    });
  });

  // --- Money (SAMPLE) --------------------------------------------------------
  type Entry = Omit<
    Prisma.TransactionUncheckedCreateInput,
    "createdById" | "originalAmountMinor"
  > & {
    createdById?: string;
    originalAmountMinor?: number;
    /** Who approves it (never the creator). Left out = stays pending. */
    approver?: string;
    /** Index into this list of the entry this one corrects. */
    corrects?: number;
  };

  const entries: Entry[] = [
    // 0-6: campaign
    {
      direction: "in",
      bucket: "campaign",
      occurredOn: day("2026-09-05"),
      amountCents: 150_000,
      method: "cash",
      donorId: donors.anonymous.id,
      description: "SAMPLE: Donations at the Colihaut fundraiser",
      approver: U.reviewer,
    },
    {
      direction: "out",
      bucket: "campaign",
      occurredOn: day("2026-09-12"),
      amountCents: 32_000,
      method: "cheque",
      category: "events",
      payeeName: "SAMPLE Printery Ltd",
      payeeKind: "business",
      description: "SAMPLE: Flyers for the community meeting",
      approver: U.reviewer,
    },
    {
      direction: "in",
      bucket: "campaign",
      occurredOn: day("2026-09-20"),
      amountCents: 54_000,
      feesCents: 1_350,
      originalCurrency: "USD",
      originalAmountMinor: 20_000,
      fxRate: "2.7",
      method: "bank_transfer",
      donorId: donors.named.id,
      description: "SAMPLE: Gift from the diaspora (US$200.00)",
      approver: U.reviewer,
    },
    {
      direction: "out",
      bucket: "campaign",
      occurredOn: day("2026-10-03"),
      amountCents: 18_000,
      method: "cash",
      category: "transport",
      payeeName: "SAMPLE Bus Service",
      payeeKind: "business",
      description: "SAMPLE: Bus for elders to the health fair",
      approver: U.reviewer,
    },
    {
      direction: "in",
      bucket: "campaign",
      occurredOn: day("2026-10-15"),
      amountCents: 80_000,
      method: "cash",
      description: "SAMPLE: Donations at the Dublanc meeting",
      approver: U.reviewer,
      createdById: U.admin,
    },
    {
      direction: "out",
      bucket: "campaign",
      occurredOn: day("2026-10-20"),
      amountCents: 45_000,
      method: "cheque",
      category: "events",
      payeeName: "SAMPLE Sound Systems",
      payeeKind: "business",
      description: "SAMPLE: Sound system for the youth event",
      approver: U.reviewer,
    },
    {
      direction: "out",
      bucket: "campaign",
      occurredOn: day("2026-11-02"),
      amountCents: -4_500,
      method: "cheque",
      category: "events",
      payeeName: "SAMPLE Sound Systems",
      payeeKind: "business",
      description: "SAMPLE correction: the invoice was EC$405.00, not EC$450.00",
      corrects: 5,
      approver: U.reviewer,
    },
    // 7-11: restricted to the Bioche court
    {
      direction: "in",
      bucket: "restricted",
      projectId: court.id,
      occurredOn: day("2026-09-08"),
      amountCents: 250_000,
      method: "bank_transfer",
      donorId: donors.club.id,
      description: "SAMPLE: Gift for the Bioche court",
      approver: U.reviewer,
    },
    {
      direction: "out",
      bucket: "restricted",
      projectId: court.id,
      occurredOn: day("2026-09-18"),
      amountCents: 120_000,
      method: "cheque",
      category: "materials",
      payeeName: "SAMPLE Hardware Ltd",
      payeeKind: "business",
      description: "SAMPLE: Chain-link fencing and posts",
      approver: U.reviewer,
    },
    {
      direction: "out",
      bucket: "restricted",
      projectId: court.id,
      occurredOn: day("2026-09-19"),
      amountCents: 60_000,
      method: "cash",
      category: "labour",
      payeeKind: "workers",
      workersCount: 3,
      workDays: "2",
      description: "SAMPLE: Labour to put up the fence",
      approver: U.reviewer,
    },
    {
      direction: "in",
      bucket: "restricted",
      projectId: court.id,
      occurredOn: day("2026-10-10"),
      amountCents: 35_000,
      method: "in_kind",
      isEstimate: true,
      donorId: donors.hardware.id,
      description: "SAMPLE: 30 bags of cement (estimated value)",
      approver: U.reviewer,
    },
    {
      direction: "in",
      bucket: "restricted",
      projectId: court.id,
      occurredOn: day("2026-11-14"),
      amountCents: 50_000,
      method: "online",
      description: "SAMPLE: Online gift for the court",
      approver: U.reviewer,
    },
    // 12-13: Fund (approved by a board member)
    {
      direction: "in",
      bucket: "fund",
      projectId: fundSetup.id,
      occurredOn: day("2026-11-20"),
      amountCents: 100_000,
      method: "bank_transfer",
      description: "SAMPLE: First gift to the Fund",
      approver: U.board,
    },
    {
      direction: "out",
      bucket: "fund",
      projectId: fundSetup.id,
      occurredOn: day("2026-12-01"),
      amountCents: 15_000,
      method: "cheque",
      category: "admin",
      payeeName: "SAMPLE Registry Office",
      payeeKind: "organisation",
      description: "SAMPLE: Registration filing fee",
      approver: U.board,
    },
    // 14: still waiting for a second person
    {
      direction: "in",
      bucket: "campaign",
      projectId: gasStation.id,
      occurredOn: day("2026-12-15"),
      amountCents: 20_000,
      method: "cash",
      description: "SAMPLE: Donation towards the gas station (awaiting approval)",
    },
  ];

  const ids: string[] = [];
  for (const e of entries) {
    const { approver, corrects, createdById, originalAmountMinor, ...data } = e;
    const creator = createdById ?? U.treasurer;
    const created = await as(creator, (tx) =>
      tx.transaction.create({
        data: {
          ...data,
          originalAmountMinor: originalAmountMinor ?? (data.amountCents as number),
          correctionOfId: corrects === undefined ? undefined : ids[corrects],
          createdById: creator,
          isSample: true,
        },
      }),
    );
    ids.push(created.id);
    if (approver) {
      await as(approver, (tx) =>
        tx.transaction.update({
          where: { id: created.id },
          data: { status: "approved", approvedById: approver, approvedAt: new Date() },
        }),
      );
    }
  }

  // --- Two reconciled months (campaign account) ------------------------------
  const ledger: LedgerEntry[] = (await prisma.transaction.findMany()).map((t) => ({
    direction: t.direction,
    bucket: t.bucket,
    status: t.status,
    amountCents: t.amountCents,
    feesCents: t.feesCents,
    method: t.method,
    occurredOn: t.occurredOn,
  }));

  for (const [month, bankAdjust, explanation] of [
    ["2026-09-01", 0, null],
    [
      "2026-10-01",
      4_500,
      "SAMPLE: The sound system entry of 20 Oct was EC$45.00 too high. A correction entry was added on 2 Nov.",
    ],
  ] as const) {
    const book = bookBalanceCents(ledger, "campaign", monthEnd(day(month)));
    const bank = book + bankAdjust;
    // Prepared by the treasurer (the database works out the book balance itself)...
    const draft = await as(U.treasurer, (tx) =>
      tx.reconciliationDraft.create({
        data: {
          bucket: "campaign",
          month: day(month),
          bankBalanceCents: bank,
          bookBalanceCents: book,
          differenceCents: bank - book,
          explanation,
          preparedById: U.treasurer,
          isSample: true,
        },
      }),
    );
    // ...and checked by the reviewer, which copies the prepared figures across.
    await as(U.reviewer, (tx) =>
      tx.reconciliation.create({
        data: {
          draftId: draft.id,
          bucket: draft.bucket,
          month: draft.month,
          bankBalanceCents: draft.bankBalanceCents,
          bookBalanceCents: draft.bookBalanceCents,
          differenceCents: draft.differenceCents,
          explanation: draft.explanation,
          preparedById: draft.preparedById,
          checkedById: U.reviewer,
        },
      }),
    );
  }

  // --- Events and an update --------------------------------------------------
  await as(U.editor, async (tx) => {
    await tx.event.createMany({
      data: [
        {
          slug: "sample-bioche-court-day-of-service",
          title: "SAMPLE: Day of service at the Bioche court",
          description: "SAMPLE text. Help repair the court floor. Bring gloves and water.",
          type: "day_of_service",
          startsAt: daysFromNow(7, 12),
          endsAt: daysFromNow(7, 18),
          place: "Bioche basketball court",
          village: "bioche",
          audience: "Everyone",
          organiser: "SAMPLE organiser",
          approved: true,
          approvedById: U.editor,
          isSample: true,
        },
        {
          slug: "sample-colihaut-beach-clean-up",
          title: "SAMPLE: Colihaut beach clean-up",
          type: "clean_up",
          startsAt: daysFromNow(14, 11),
          place: "Colihaut bay front",
          village: "colihaut",
          audience: "Youths and families",
          organiser: "SAMPLE youth group",
          approved: true,
          approvedById: U.editor,
          isSample: true,
        },
        {
          slug: "sample-dublanc-fishers-meeting",
          title: "SAMPLE: Fishers' meeting on the gas station",
          type: "meeting",
          startsAt: daysFromNow(30, 22),
          place: "Dublanc (TODO-CONFIRM venue)",
          village: "dublanc",
          audience: "Fishers and their families",
          organiser: "SAMPLE organiser",
          approved: true,
          approvedById: U.editor,
          isSample: true,
        },
        {
          // On the year plan, but the day may still move.
          slug: "sample-bioche-harvest-day",
          title: "SAMPLE: Bioche harvest day",
          type: "cultural",
          startsAt: daysFromNow(75, 14),
          place: "Bioche (TODO-CONFIRM venue)",
          village: "bioche",
          audience: "Everyone",
          organiser: "SAMPLE village council",
          dateToConfirm: true,
          approved: true,
          approvedById: U.editor,
          isSample: true,
        },
      ],
    });
    await tx.update.create({
      data: {
        slug: "sample-bioche-court-fence-is-up",
        title: "SAMPLE: The Bioche court fence is up",
        body: "SAMPLE text. Three workers finished the fence in two days. Next: the floor.",
        status: "published",
        publishedAt: day("2026-09-27"),
        projectId: court.id,
        villages: ["bioche"],
        authorId: U.editor,
        isSample: true,
      },
    });
  });

  // --- The emergency page (SAMPLE: the real shelters and numbers are TODO-CONFIRM) ---
  await as(U.editor, (tx) =>
    tx.emergencyItem.createMany({
      data: [
        {
          kind: "phone_number",
          village: null,
          position: 0,
          name: "SAMPLE Police, fire and ambulance (TODO-CONFIRM)",
          phone: "767 555 0100",
          isSample: true,
        },
        {
          kind: "phone_number",
          village: null,
          position: 1,
          name: "SAMPLE Disaster office (TODO-CONFIRM)",
          phone: "767 555 0101",
          isSample: true,
        },
        {
          kind: "shelter",
          village: "colihaut",
          name: "SAMPLE Colihaut shelter (TODO-CONFIRM building)",
          status: "open",
          details: "SAMPLE text. Bring water, bedding and your medicines.",
          isSample: true,
        },
        {
          kind: "shelter",
          village: "dublanc",
          name: "SAMPLE Dublanc shelter (TODO-CONFIRM building)",
          isSample: true,
        },
        {
          kind: "shelter",
          village: "bioche",
          name: "SAMPLE Bioche shelter (TODO-CONFIRM building)",
          status: "limited",
          isSample: true,
        },
        {
          kind: "road",
          village: null,
          name: "SAMPLE Main road, Colihaut to Dublanc",
          status: "limited",
          details: "SAMPLE text. One lane open past the landslide.",
          isSample: true,
        },
        {
          kind: "road",
          village: "bioche",
          name: "SAMPLE Bioche access road",
          status: "closed",
          isSample: true,
        },
        {
          kind: "supply",
          village: "dublanc",
          name: "SAMPLE Water point, Dublanc (TODO-CONFIRM)",
          status: "open",
          details: "SAMPLE text. Drinking water, 8 am to 4 pm.",
          isSample: true,
        },
      ],
    }),
  );

  // --- Problems reported (SAMPLE): staff-entered, so no sender fingerprint. Every report
  // arrives hidden; the editor then publishes it and sets its status.
  const reports = [
    {
      kind: "road",
      village: "colihaut",
      place: "SAMPLE The bend below the school",
      description: "SAMPLE text. A deep pothole on the bend, filling with water after rain.",
      status: "passed_on",
      statusNote: "SAMPLE Letter to the Ministry of Public Works, 2 Dec 2026.",
    },
    {
      kind: "light",
      village: "dublanc",
      place: "SAMPLE Syndicate junction",
      description: "SAMPLE text. The street light at the junction has been out for three weeks.",
      status: "open",
      statusNote: null,
    },
    {
      kind: "drain",
      village: "bioche",
      place: "SAMPLE By the bus stop",
      description: "SAMPLE text. The drain is blocked and the road floods in heavy rain.",
      status: "fixed",
      statusNote: "SAMPLE Cleared by a volunteer crew.",
    },
  ] as const;
  await as(U.editor, async (tx) => {
    for (const r of reports) {
      const { status, statusNote, ...rest } = r;
      const row = await tx.issue.create({
        data: { ...rest, isSample: true },
        select: { id: true },
      });
      await tx.issue.update({
        where: { id: row.id },
        data: { published: true, status, statusNote },
      });
    }
  });

  console.log(
    `Seeded SAMPLE data: 4 projects (${electricity.slug} has 3 actions), ${ids.length} money ` +
      "entries (1 pending, 1 correction, 1 in US$), 2 reconciled months, 4 upcoming events (1 with its date to be confirmed), 3 problems reported.",
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
