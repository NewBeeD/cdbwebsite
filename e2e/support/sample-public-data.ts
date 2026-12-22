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
 * What the home page should show from this data (campaign + restricted, approved only):
 * raised 1,500.00 + 540.00; spent 320.00 + 13.50 fees; in-kind 350.00 beside the totals.
 * The Fund's approved 1,000.00 and a pending 200.00 must never be counted.
 */
export const EXPECTED_HOME_MONEY = {
  raised: "EC$2,040.00",
  spent: "EC$333.50",
  fees: "EC$13.50",
  balance: "EC$1,706.50",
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
  update: "SAMPLE: The court fence is up",
  partner: "SAMPLE Hardware Supplier",
  problem: "SAMPLE: The floor needs more cement than costed",
  thanked: "SAMPLE Thanked Volunteer",
  /** Agreed to be thanked by name, then withdrew: must never show. */
  withdrawn: "SAMPLE Withdrawn Volunteer",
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

  // Money: [direction, bucket, amount, fees, method, project, approver or null].
  const entries: [string, string, number, number, string, string | null, string | null][] = [
    ["in", "campaign", 150_000, 0, "cash", null, SAMPLE_APPROVERS.reviewer],
    ["in", "campaign", 54_000, 1_350, "bank_transfer", null, SAMPLE_APPROVERS.reviewer],
    ["out", "campaign", 32_000, 0, "cheque", null, SAMPLE_APPROVERS.reviewer],
    ["in", "restricted", 35_000, 0, "in_kind", projectIds.court, SAMPLE_APPROVERS.reviewer],
    ["in", "fund", 100_000, 0, "bank_transfer", projectIds.fund, SAMPLE_APPROVERS.board],
    ["in", "campaign", 20_000, 0, "cash", null, null],
  ];
  for (const [direction, bucket, amount, fees, method, projectId, approver] of entries) {
    const id = await db.transaction(async (tx) => {
      await as(tx, treasurer);
      const { rows } = await tx.query<{ id: string }>(
        `INSERT INTO transactions
           (direction, bucket, occurred_on, amount_cents, fees_cents, original_amount_minor,
            method, is_estimate, category, description, project_id, created_by, is_sample)
         VALUES ($1::tx_direction, $2::bucket, '2026-10-01', $3, $4, $3, $5::tx_method,
                 $5 = 'in_kind', CASE WHEN $1 = 'out' THEN 'events'::tx_category END,
                 'SAMPLE entry', $6, $7, true)
         RETURNING id`,
        [direction, bucket, amount, fees, method, projectId, treasurer],
      );
      return rows[0].id;
    });
    if (approver) {
      await db.transaction(async (tx) => {
        await as(tx, approver);
        await tx.query(
          `UPDATE transactions SET status = 'approved', approved_by = $2 WHERE id = $1`,
          [id, approver],
        );
      });
    }
  }

  await db.transaction(async (tx) => {
    await as(tx, editor);
    await tx.query(
      `INSERT INTO events
         (slug, title, description, type, starts_at, ends_at, place, village, audience,
          organiser, approved, approved_by, is_sample)
       VALUES
         ($1, $2, 'SAMPLE text. Bring gloves, water.', 'day_of_service',
          now() + interval '7 days', now() + interval '7 days 4 hours',
          'Bioche basketball court', 'bioche', 'Everyone', 'SAMPLE organiser', true, $4, true),
         ('sample-e2e-hidden', $3, NULL, 'meeting', now() + interval '1 day', NULL,
          'Colihaut', 'colihaut', NULL, 'SAMPLE organiser', false, NULL, true)`,
      [SAMPLE_NAMES.eventSlug, SAMPLE_NAMES.event, SAMPLE_NAMES.hiddenEvent, editor],
    );
    await tx.query(
      `INSERT INTO updates (slug, title, body, status, published_at, project_id, villages,
                            author_id, is_sample)
       VALUES ('sample-e2e-fence', $1, 'SAMPLE text. Three workers finished the fence.',
               'published', '2026-09-27T12:00:00Z', $2, '{bioche}', $3, true)`,
      [SAMPLE_NAMES.update, projectIds.court, editor],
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
}
