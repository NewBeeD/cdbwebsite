// SAMPLE public data for the e2e database, so pages that read the database have something
// to show. Every row is is_sample = true and every name says SAMPLE. Money goes in through
// the real rules: entered as the treasurer, approved by a different person.

import type { PGlite, Transaction } from "@electric-sql/pglite";
import { E2E_USERS } from "./config";

/** Approvers with no login: they exist only so money can be approved by a second person. */
export const SAMPLE_APPROVERS = {
  reviewer: "e2e00000-0000-4000-8000-000000000101",
  board: "e2e00000-0000-4000-8000-000000000102",
} as const;

/**
 * What the home page (and Every Dollar's default view) should show from this data
 * (campaign + restricted, approved only): raised 1,500.00 + 540.00 + 270.00 (US$100) + 50.00;
 * spent 320.00 - 20.00 (a correction) + 300.00 (labour) + 13.50 + 10.00 fees; in-kind 350.00
 * beside the totals. The Fund's approved 1,000.00 and a pending 200.00 must never be counted.
 */
export const EXPECTED_HOME_MONEY = {
  raised: "EC$2,360.00",
  spent: "EC$623.50",
  fees: "EC$23.50",
  balance: "EC$1,736.50",
  inKind: "EC$350.00",
} as const;

export const SAMPLE_NAMES = {
  court: "SAMPLE Bioche court rehab",
  electricity: "SAMPLE Electricity for Syndicate",
  paused: "SAMPLE Colihaut jetty lights",
  pausedReason: "SAMPLE: waiting for the land title",
  fundProject: "SAMPLE Set up the Fund",
  idea: "SAMPLE Bioche reading corner",
  event: "SAMPLE: Day of service at the court",
  eventSlug: "sample-e2e-day-of-service",
  hiddenEvent: "SAMPLE: Not approved yet",
  pastEvent: "SAMPLE: Beach clean-up",
  pastRecap: "SAMPLE text. Forty people filled twelve bags.",
  eventContact: "SAMPLE Contact Person",
  update: "SAMPLE: The court fence is up",
  /** An older post with a Facebook video, tagged Dublanc, about no project. */
  videoUpdate: "SAMPLE: Meet a Dublanc baker",
  videoUrl: "https://www.facebook.com/SamplePage/videos/1234567890/",
  /** A draft: must never show. */
  draftUpdate: "SAMPLE: Not published yet",
  partner: "SAMPLE Hardware Supplier",
  problem: "SAMPLE: The floor needs more cement than costed",
  thanked: "SAMPLE Thanked Volunteer",
  /** Agreed to be thanked by name, then withdrew: must never show. */
  withdrawn: "SAMPLE Withdrawn Volunteer",
  /** Agreed to be named as a donor. */
  namedDonor: "SAMPLE Named Donor",
  /** Gave without agreeing to be named: must never show. */
  shyDonor: "SAMPLE Shy Donor",
  /** One of three workers paid by the day: people paid are never named. */
  workerName: "SAMPLE Worker Name",
  soundHire: "SAMPLE: Sound system for the town meeting",
  soundBusiness: "SAMPLE Sound System Hire",
  fundGift: "SAMPLE: Gift to the Fund",
  /** On the emergency page. */
  emergencyNumber: "SAMPLE Police, fire and ambulance",
  shelter: "SAMPLE Bioche shelter",
  closedRoad: "SAMPLE Bioche access road",
  /** Entered but not approved: must never show in public. */
  pendingEntry: "SAMPLE: Pending gift, not approved",
} as const;

async function as(tx: Transaction, userId: string) {
  await tx.query(`SELECT set_config('app.user_id', $1, true)`, [userId]);
}

export async function seedPublicSample(db: PGlite): Promise<void> {
  const treasurer = E2E_USERS.treasurer.id;
  const editor = E2E_USERS.editor.id;

  await db.query(
    `INSERT INTO users (id, email, display_name, roles) VALUES
       ($1, 'reviewer@sample.invalid', 'SAMPLE Reviewer', '{reviewer}'),
       ($2, 'board@sample.invalid', 'SAMPLE Fund board member', '{board_member}')`,
    [SAMPLE_APPROVERS.reviewer, SAMPLE_APPROVERS.board],
  );

  const projectIds = await db.transaction(async (tx) => {
    await as(tx, editor);
    const project = async (sql: string, params: unknown[]) =>
      (await tx.query<{ id: string }>(sql, params)).rows[0].id;
    const insert = `INSERT INTO projects
        (slug, name, villages, place, status, hold_reason, summary, bucket, is_sample)
      VALUES ($1, $2, $3::village[], $4, $5::project_status, $6, $7, $8::bucket, true)
      RETURNING id`;

    const court = await project(insert, [
      "sample-e2e-court",
      SAMPLE_NAMES.court,
      "{bioche}",
      null,
      "in_progress",
      null,
      "SAMPLE text. Fix the fence, floor, hoops and lights.",
      "restricted",
    ]);
    await tx.query(
      `INSERT INTO milestones (project_id, position, title, done, done_on) VALUES
         ($1, 0, 'Fencing done', true, '2026-09-26'),
         ($1, 1, 'Floor repaired', false, NULL),
         ($1, 2, 'Hoops and nets', false, NULL),
         ($1, 3, 'Lights', false, NULL)`,
      [court],
    );

    const electricity = await project(insert, [
      "sample-e2e-electricity",
      SAMPLE_NAMES.electricity,
      "{dublanc}",
      "Syndicate",
      "advocating",
      null,
      "SAMPLE text. Only government and the utility can deliver this.",
      "campaign",
    ]);
    await tx.query(
      `INSERT INTO advocacy_actions (project_id, taken_on, type, sent_to, summary) VALUES
         ($1, '2026-09-15', 'letter', 'SAMPLE Ministry', 'SAMPLE letter asking for a survey'),
         ($1, '2026-12-02', 'follow_up', 'SAMPLE Ministry', 'SAMPLE follow-up letter')`,
      [electricity],
    );

    await project(insert, [
      "sample-e2e-paused",
      SAMPLE_NAMES.paused,
      "{colihaut}",
      null,
      "on_hold",
      SAMPLE_NAMES.pausedReason,
      "SAMPLE text. Lights along the jetty.",
      "campaign",
    ]);
    const fund = await project(insert, [
      "sample-e2e-fund",
      SAMPLE_NAMES.fundProject,
      "{colihaut,dublanc,bioche}",
      null,
      "planning",
      null,
      "SAMPLE text. The Fund's own project.",
      "fund",
    ]);
    await project(insert, [
      "sample-e2e-idea",
      SAMPLE_NAMES.idea,
      "{bioche}",
      null,
      "idea",
      null,
      "SAMPLE text. Just an idea so far.",
      "campaign",
    ]);
    // Link some projects to manifesto plans, for the plans' "Linked projects" lists.
    await tx.query(
      `UPDATE projects SET plan_slug = CASE slug
         WHEN 'sample-e2e-court' THEN 'youth-and-sport'
         WHEN 'sample-e2e-electricity' THEN 'roads-water-and-power'
         WHEN 'sample-e2e-paused' THEN 'roads-water-and-power'
         WHEN 'sample-e2e-fund' THEN 'constituency-development-fund'
       END
       WHERE slug IN ('sample-e2e-court', 'sample-e2e-electricity', 'sample-e2e-paused',
                      'sample-e2e-fund')`,
    );
    return { court, fund };
  });

  // Donors: one agreed to be named, one did not (their name must never show).
  const donors = await db.transaction(async (tx) => {
    await as(tx, treasurer);
    const donor = async (name: string, location: string, country: string) =>
      (
        await tx.query<{ id: string }>(
          `INSERT INTO donors (name, location, country, contact, is_sample)
           VALUES ($1, $2::donor_location, $3, '+1 767 555 0199', true) RETURNING id`,
          [name, location, country],
        )
      ).rows[0].id;
    const named = await donor(SAMPLE_NAMES.namedDonor, "diaspora", "US");
    const shy = await donor(SAMPLE_NAMES.shyDonor, "local", "DM");
    await tx.query(
      `INSERT INTO consents (purpose, subject_name, given_by, donor_id, given_on, recorded_by)
       VALUES ('name', $1, $1, $2, '2026-10-01', $3)`,
      [SAMPLE_NAMES.namedDonor, named, treasurer],
    );
    return { named, shy };
  });

  // Money, entered by the treasurer and approved by someone else (or left pending).
  type Entry = {
    direction: "in" | "out";
    bucket: "campaign" | "restricted" | "fund";
    on: string;
    amount: number;
    fees?: number;
    method: string;
    description: string;
    project?: string;
    donor?: string;
    currency?: [code: string, originalMinor: number, rate: string];
    category?: string;
    payee?: [kind: string, name: string | null, workers: number | null, days: number | null];
    corrects?: number;
    approver: string | null;
  };
  const entries: Entry[] = [
    {
      direction: "in",
      bucket: "campaign",
      on: "2026-10-01",
      amount: 150_000,
      method: "cash",
      description: "SAMPLE: Fundraiser fish fry takings",
      approver: SAMPLE_APPROVERS.reviewer,
    },
    {
      direction: "in",
      bucket: "campaign",
      on: "2026-10-01",
      amount: 54_000,
      fees: 1_350,
      method: "bank_transfer",
      description: "SAMPLE: Bank transfer gift",
      approver: SAMPLE_APPROVERS.reviewer,
    },
    {
      direction: "out",
      bucket: "campaign",
      on: "2026-10-01",
      amount: 32_000,
      method: "cheque",
      description: SAMPLE_NAMES.soundHire,
      category: "events",
      payee: ["business", SAMPLE_NAMES.soundBusiness, null, null],
      approver: SAMPLE_APPROVERS.reviewer,
    },
    {
      direction: "in",
      bucket: "restricted",
      on: "2026-10-01",
      amount: 35_000,
      method: "in_kind",
      description: "SAMPLE: Fencing wire, donated",
      project: projectIds.court,
      approver: SAMPLE_APPROVERS.reviewer,
    },
    {
      direction: "in",
      bucket: "fund",
      on: "2026-10-01",
      amount: 100_000,
      method: "bank_transfer",
      description: SAMPLE_NAMES.fundGift,
      project: projectIds.fund,
      approver: SAMPLE_APPROVERS.board,
    },
    {
      direction: "in",
      bucket: "campaign",
      on: "2026-10-01",
      amount: 20_000,
      method: "cash",
      description: SAMPLE_NAMES.pendingEntry,
      approver: null,
    },
    // November: a US$ gift from the diaspora (named, with consent), a local gift (not
    // named), three workers paid by the day, and a correction to October's sound hire.
    {
      direction: "in",
      bucket: "campaign",
      on: "2026-11-04",
      amount: 27_000,
      fees: 1_000,
      method: "online",
      description: "SAMPLE: Online gift",
      donor: donors.named,
      currency: ["USD", 10_000, "2.7"],
      approver: SAMPLE_APPROVERS.reviewer,
    },
    {
      direction: "in",
      bucket: "campaign",
      on: "2026-11-10",
      amount: 5_000,
      method: "cash",
      description: "SAMPLE: Cash gift",
      donor: donors.shy,
      approver: SAMPLE_APPROVERS.reviewer,
    },
    {
      direction: "out",
      bucket: "campaign",
      on: "2026-11-12",
      amount: 30_000,
      method: "cash",
      description: "SAMPLE: Clearing the Colihaut river path",
      category: "labour",
      payee: ["workers", SAMPLE_NAMES.workerName, 3, 2],
      approver: SAMPLE_APPROVERS.reviewer,
    },
    {
      direction: "out",
      bucket: "campaign",
      on: "2026-11-15",
      amount: -2_000,
      method: "cheque",
      description: "SAMPLE: The sound hire cost less than entered",
      category: "events",
      payee: ["business", SAMPLE_NAMES.soundBusiness, null, null],
      corrects: 2,
      approver: SAMPLE_APPROVERS.reviewer,
    },
  ];
  const ids: string[] = [];
  for (const e of entries) {
    const [currency, originalMinor, rate] = e.currency ?? ["XCD", e.amount, "1"];
    const [payeeKind, payeeName, workers, days] = e.payee ?? [null, null, null, null];
    const id = await db.transaction(async (tx) => {
      await as(tx, treasurer);
      const { rows } = await tx.query<{ id: string }>(
        `INSERT INTO transactions
           (direction, bucket, occurred_on, amount_cents, fees_cents, original_currency,
            original_amount_minor, fx_rate, method, is_estimate, category, description,
            project_id, donor_id, payee_kind, payee_name, workers_count, work_days,
            correction_of, created_by, is_sample)
         VALUES ($1::tx_direction, $2::bucket, $3, $4, $5, $6, $7, $8::numeric, $9::tx_method,
                 $9 = 'in_kind', $10::tx_category, $11, $12, $13, $14::payee_kind, $15, $16,
                 $17, $18, $19, true)
         RETURNING id`,
        [
          e.direction,
          e.bucket,
          e.on,
          e.amount,
          e.fees ?? 0,
          currency,
          originalMinor,
          rate,
          e.method,
          e.category ?? null,
          e.description,
          e.project ?? null,
          e.donor ?? null,
          payeeKind,
          payeeName,
          workers,
          days,
          e.corrects === undefined ? null : ids[e.corrects],
          treasurer,
        ],
      );
      return rows[0].id;
    });
    ids.push(id);
    if (e.approver) {
      const approver = e.approver;
      await db.transaction(async (tx) => {
        await as(tx, approver);
        await tx.query(
          `UPDATE transactions SET status = 'approved', approved_by = $2 WHERE id = $1`,
          [id, approver],
        );
      });
    }
  }

  // The sound hire's receipt: a private original and an approved, redacted public copy.
  // And October's campaign account, checked against the bank by two people.
  await db.transaction(async (tx) => {
    await as(tx, treasurer);
    const { rows } = await tx.query<{ id: string }>(
      `INSERT INTO documents (kind, title, storage_path, mime_type, transaction_id, uploaded_by)
       VALUES ('receipt', 'SAMPLE receipt (original)', 'sample/receipt-original.jpg',
               'image/jpeg', $1, $2) RETURNING id`,
      [ids[2], treasurer],
    );
    await tx.query(
      `INSERT INTO documents (kind, title, storage_path, mime_type, transaction_id, is_public,
         redacted_from, uploaded_by, approved_by, approved_at)
       VALUES ('receipt', 'SAMPLE receipt (redacted)', 'sample/receipt-redacted.jpg',
               'image/jpeg', $1, true, $2, $3, $4, now())`,
      [ids[2], rows[0].id, treasurer, SAMPLE_APPROVERS.reviewer],
    );
    // Book balance at 31 Oct: 1,500.00 + 540.00 - 13.50 fees - 320.00 = 1,706.50.
    // The database works out the book balance; the bank figure is typed in.
    const draft = await tx.query<{ id: string }>(
      `INSERT INTO reconciliation_drafts (bucket, month, bank_balance_cents, book_balance_cents,
         difference_cents, prepared_by, is_sample)
       VALUES ('campaign', '2026-10-01', 170650, 0, 0, $1, true) RETURNING id`,
      [treasurer],
    );
    await tx.query(
      `INSERT INTO reconciliations (draft_id, checked_by, bucket, month, bank_balance_cents,
         book_balance_cents, difference_cents, prepared_by)
       SELECT id, $2, bucket, month, bank_balance_cents, book_balance_cents, difference_cents,
              prepared_by
       FROM reconciliation_drafts WHERE id = $1`,
      [draft.rows[0].id, SAMPLE_APPROVERS.reviewer],
    );
  });

  await db.transaction(async (tx) => {
    await as(tx, editor);
    await tx.query(
      `INSERT INTO events
         (slug, title, description, type, starts_at, ends_at, place, village, audience,
          organiser, contact_name, contact_phone, approved, approved_by, recap, is_sample)
       VALUES
         ($1, $2, 'SAMPLE text. Bring gloves, water.', 'day_of_service',
          now() + interval '7 days', now() + interval '7 days 4 hours',
          'Bioche basketball court', 'bioche', 'Everyone', 'SAMPLE organiser', $6,
          '767 555 0123', true, $4, NULL, true),
         ('sample-e2e-hidden', $3, NULL, 'meeting', now() + interval '1 day', NULL,
          'Colihaut', 'colihaut', NULL, 'SAMPLE organiser', NULL, NULL, false, NULL, NULL, true),
         ('sample-e2e-past', $5, NULL, 'clean_up', now() - interval '10 days', NULL,
          'Colihaut beach', 'colihaut', 'Everyone', 'SAMPLE organiser', NULL, NULL, true,
          $4, $7, true)`,
      [
        SAMPLE_NAMES.eventSlug,
        SAMPLE_NAMES.event,
        SAMPLE_NAMES.hiddenEvent,
        editor,
        SAMPLE_NAMES.pastEvent,
        SAMPLE_NAMES.eventContact,
        SAMPLE_NAMES.pastRecap,
      ],
    );
    await tx.query(
      `INSERT INTO updates (slug, title, body, status, published_at, project_id, villages,
                            author_id, is_sample)
       VALUES ('sample-e2e-fence', $1, 'SAMPLE text. Three workers finished the fence.',
               'published', '2026-09-27T12:00:00Z', $2, '{bioche}', $3, true)`,
      [SAMPLE_NAMES.update, projectIds.court, editor],
    );
    await tx.query(
      `INSERT INTO updates (slug, title, body, status, published_at, villages, video_url,
                            author_id, is_sample)
       VALUES ('sample-e2e-baker', $1, 'SAMPLE text. **Fresh bread** every morning in Dublanc.',
               'published', '2026-09-20T12:00:00Z', '{dublanc}', $2, $3, true),
              ('sample-e2e-draft', $4, 'SAMPLE text.', 'draft', NULL, '{dublanc}', NULL, $3, true)`,
      [SAMPLE_NAMES.videoUpdate, SAMPLE_NAMES.videoUrl, editor, SAMPLE_NAMES.draftUpdate],
    );

    // The court's page: budget, a partner, a volunteer day, an open problem, thank-yous.
    await tx.query(
      `UPDATE projects SET budget_cents = 500000, start_on = '2026-09-01',
                      expected_finish_on = '2027-03-31' WHERE id = $1`,
      [projectIds.court],
    );
    await tx.query(
      `INSERT INTO project_partners (project_id, position, name, kind, contribution, is_sample)
       VALUES ($1, 0, $2, 'business', 'SAMPLE text. Fencing wire at cost.', true)`,
      [projectIds.court, SAMPLE_NAMES.partner],
    );
    await tx.query(
      `INSERT INTO volunteer_sessions (project_id, worked_on, people_count, hours, activity,
                                      is_sample)
       VALUES ($1, '2026-09-19', 9, 36, 'SAMPLE text. Put up the fence.', true),
              ($1, '2026-09-26', 3, 7.5, 'SAMPLE text. Painted the posts.', true)`,
      [projectIds.court],
    );
    await tx.query(
      `INSERT INTO project_problems (project_id, noted_on, summary, impact, is_sample)
       VALUES ($1, '2026-10-05', $2, 'SAMPLE text. Floor work waits for the money.', true)`,
      [projectIds.court, SAMPLE_NAMES.problem],
    );
    for (const name of [SAMPLE_NAMES.thanked, SAMPLE_NAMES.withdrawn]) {
      const { rows } = await tx.query<{ id: string }>(
        `INSERT INTO consents (purpose, subject_name, given_by, given_on, recorded_by)
         VALUES ('name', $1, $1, '2026-09-01', $2) RETURNING id`,
        [name, editor],
      );
      await tx.query(`INSERT INTO volunteer_thanks (project_id, consent_id) VALUES ($1, $2)`, [
        projectIds.court,
        rows[0].id,
      ]);
    }
    await tx.query(`UPDATE consents SET withdrawn_on = '2026-10-01' WHERE subject_name = $1`, [
      SAMPLE_NAMES.withdrawn,
    ]);
  });

  // The emergency page.
  await db.transaction(async (tx) => {
    await as(tx, editor);
    await tx.query(
      `INSERT INTO emergency_items
         (kind, village, position, name, phone, status, details, is_sample, updated_at)
       VALUES ('phone_number', NULL, 0, $1, '767 555 0100', NULL, NULL, true, now()),
              ('shelter', 'bioche', 0, $2, NULL, 'limited', 'SAMPLE text. Bring bedding.', true, now()),
              ('road', 'bioche', 0, $3, NULL, 'closed', NULL, true, now())`,
      [SAMPLE_NAMES.emergencyNumber, SAMPLE_NAMES.shelter, SAMPLE_NAMES.closedRoad],
    );
  });
}
