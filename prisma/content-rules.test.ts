/**
 * The content admin's rules (migration *_content_admin), proved inside the database: who may
 * change projects, milestones, posts, photos, events and site settings, whatever the app does.
 * Also the news rules (migration *_news): a post's video address and the private sign-up list.
 */
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createMigratedDb } from "@/test/pglite";

const U = {
  admin: "00000000-0000-4000-8000-0000000000a1",
  editor: "00000000-0000-4000-8000-0000000000a2",
  lead: "00000000-0000-4000-8000-0000000000a3",
  otherLead: "00000000-0000-4000-8000-0000000000a4",
  treasurer: "00000000-0000-4000-8000-0000000000a5",
} as const;

let db: PGlite;
let own: string;
let others: string;

/** Run statements as a staff user, the way withActor() does. */
async function as<T>(user: string, fn: (tx: Transaction) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.query(`SELECT set_config('app.user_id', $1, true)`, [user]);
    return fn(tx);
  });
}

async function project(slug: string, lead: string | null): Promise<string> {
  const res = await db.query<{ id: string }>(
    `INSERT INTO projects (slug, name, villages, summary, status, lead_id, updated_at)
     VALUES ($1, 'SAMPLE project', '{colihaut}', 'SAMPLE', 'in_progress', $2, now()) RETURNING id`,
    [slug, lead],
  );
  return res.rows[0].id;
}

const addMilestone = (tx: Transaction, projectId: string, position = 0) =>
  tx.query(
    `INSERT INTO milestones (project_id, position, title, updated_at)
     VALUES ($1, $2, 'SAMPLE step', now()) RETURNING id`,
    [projectId, position],
  );

const addUpdate = (tx: Transaction, projectId: string | null, author: string, slug: string) =>
  tx.query<{ id: string }>(
    `INSERT INTO updates (slug, title, body, project_id, author_id, updated_at)
     VALUES ($1, 'SAMPLE post', 'SAMPLE body', $2, $3, now()) RETURNING id`,
    [slug, projectId, author],
  );

const addPhoto = (tx: Transaction, projectId: string | null, by: string, path: string) =>
  tx.query<{ id: string }>(
    `INSERT INTO documents (kind, title, storage_path, mime_type, project_id, uploaded_by, updated_at)
     VALUES ('photo', 'SAMPLE photo', $1, 'image/jpeg', $2, $3, now()) RETURNING id`,
    [path, projectId, by],
  );

beforeAll(async () => {
  db = await createMigratedDb();
  await db.exec(`
    INSERT INTO users (id, email, display_name, roles, active) VALUES
      ('${U.admin}', 'a@example.test', 'SAMPLE Admin', '{admin}', true),
      ('${U.editor}', 'e@example.test', 'SAMPLE Editor', '{editor}', true),
      ('${U.lead}', 'l@example.test', 'SAMPLE Lead', '{project_lead}', true),
      ('${U.otherLead}', 'o@example.test', 'SAMPLE Other lead', '{project_lead}', true),
      ('${U.treasurer}', 't@example.test', 'SAMPLE Treasurer', '{treasurer}', true);
  `);
  own = await project("sample-own", U.lead);
  others = await project("sample-others", U.otherLead);
});

afterAll(async () => {
  await db?.close();
});

describe("projects, advocacy actions and events", () => {
  it("are changed only by an admin or editor", async () => {
    await as(U.editor, (tx) =>
      tx.query(`UPDATE projects SET summary = 'SAMPLE edited' WHERE id = $1`, [own]),
    );
    for (const who of [U.lead, U.treasurer]) {
      await expect(
        as(who, (tx) => tx.query(`UPDATE projects SET summary = 'x' WHERE id = $1`, [own])),
      ).rejects.toThrow(/Only an admin or editor can change projects/);
    }
    await expect(
      as(U.lead, (tx) =>
        tx.query(
          `INSERT INTO advocacy_actions (project_id, taken_on, type, sent_to, summary)
           VALUES ($1, '2026-11-01', 'letter', 'SAMPLE Ministry', 'SAMPLE')`,
          [own],
        ),
      ),
    ).rejects.toThrow(/advocacy actions/);
    await expect(
      as(U.lead, (tx) =>
        tx.query(
          `INSERT INTO events (slug, title, type, starts_at, place, organiser, updated_at)
           VALUES ('sample-lead-event', 'SAMPLE', 'sport', now(), 'SAMPLE', 'SAMPLE', now())`,
        ),
      ),
    ).rejects.toThrow(/Only an admin or editor can change events/);
  });
});

describe("milestones and news posts", () => {
  it("let a project lead change their own project only", async () => {
    await as(U.lead, (tx) => addMilestone(tx, own, 10));
    await expect(as(U.lead, (tx) => addMilestone(tx, others, 10))).rejects.toThrow(
      /their own projects/,
    );
    await as(U.lead, (tx) => addUpdate(tx, own, U.lead, "sample-lead-own"));
    await expect(
      as(U.lead, (tx) => addUpdate(tx, others, U.lead, "sample-lead-x")),
    ).rejects.toThrow(/their own projects/);
    // A post about no project belongs to the editors.
    await expect(as(U.lead, (tx) => addUpdate(tx, null, U.lead, "sample-lead-y"))).rejects.toThrow(
      /their own projects/,
    );
    await as(U.editor, (tx) => addUpdate(tx, null, U.editor, "sample-editor-general"));
  });

  it("won't let a lead move a post onto, or off, someone else's project", async () => {
    const { rows } = await as(U.lead, (tx) => addUpdate(tx, own, U.lead, "sample-lead-move"));
    await expect(
      as(U.lead, (tx) =>
        tx.query(`UPDATE updates SET project_id = $2 WHERE id = $1`, [rows[0].id, others]),
      ),
    ).rejects.toThrow(/their own projects/);
    const theirs = await as(U.otherLead, (tx) =>
      addUpdate(tx, others, U.otherLead, "sample-other-post"),
    );
    await expect(
      as(U.lead, (tx) => tx.query(`DELETE FROM updates WHERE id = $1`, [theirs.rows[0].id])),
    ).rejects.toThrow(/their own projects/);
  });

  it("stop a lead's tick on another project's milestone", async () => {
    const { rows } = await as(U.otherLead, (tx) => addMilestone(tx, others, 20));
    const id = (rows[0] as { id: string }).id;
    await expect(
      as(U.lead, (tx) =>
        tx.query(`UPDATE milestones SET done = true, done_on = '2026-12-01' WHERE id = $1`, [id]),
      ),
    ).rejects.toThrow(/their own projects/);
  });
});

describe("photos and files", () => {
  it("follow the project: a lead adds photos to their own project only", async () => {
    await as(U.lead, (tx) => addPhoto(tx, own, U.lead, "sample/lead-own.jpg"));
    await expect(
      as(U.lead, (tx) => addPhoto(tx, others, U.lead, "sample/lead-others.jpg")),
    ).rejects.toThrow(/their own projects/);
    await expect(
      as(U.lead, (tx) => addPhoto(tx, null, U.lead, "sample/lead-none.jpg")),
    ).rejects.toThrow(/their own projects/);
  });

  it("follow a news post's project for its photos", async () => {
    const post = await as(U.lead, (tx) => addUpdate(tx, own, U.lead, "sample-lead-photos"));
    await as(U.lead, (tx) =>
      tx.query(
        `INSERT INTO documents (kind, title, storage_path, mime_type, update_id, uploaded_by, updated_at)
         VALUES ('photo', 'SAMPLE', 'sample/post.jpg', 'image/jpeg', $1, $2, now())`,
        [post.rows[0].id, U.lead],
      ),
    );
    await expect(
      db.query(
        `INSERT INTO documents (kind, title, storage_path, mime_type, update_id, uploaded_by, updated_at)
         VALUES ('letter', 'SAMPLE', 'sample/post.pdf', 'application/pdf', $1, $2, now())`,
        [post.rows[0].id, U.lead],
      ),
    ).rejects.toThrow(/documents_update_photos_only/);
  });

  it("leave money files to their own rules", async () => {
    await expect(
      as(U.editor, (tx) =>
        tx.query(
          `INSERT INTO documents (kind, title, storage_path, mime_type, uploaded_by, updated_at)
           VALUES ('receipt', 'SAMPLE', 'sample/r.jpg', 'image/jpeg', $1, now())`,
          [U.editor],
        ),
      ),
    ).rejects.toThrow(/Only an active admin or treasurer can add receipts/);
  });

  it("make a milestone's proof a photo of the same project", async () => {
    const photo = await as(U.otherLead, (tx) =>
      addPhoto(tx, others, U.otherLead, "sample/other-proof.jpg"),
    );
    const { rows } = await as(U.lead, (tx) => addMilestone(tx, own, 30));
    await expect(
      as(U.lead, (tx) =>
        tx.query(`UPDATE milestones SET proof_photo_id = $2 WHERE id = $1`, [
          (rows[0] as { id: string }).id,
          photo.rows[0].id,
        ]),
      ),
    ).rejects.toThrow(/proof must be a photo of the same project/);
  });

  it("still need a photo consent before a photo of people goes public", async () => {
    const photo = await as(U.editor, (tx) => addPhoto(tx, own, U.editor, "sample/people.jpg"));
    await expect(
      as(U.editor, (tx) =>
        tx.query(
          `UPDATE documents SET shows_people = true, is_public = true, approved_by = $2,
             approved_at = now() WHERE id = $1`,
          [photo.rows[0].id, U.editor],
        ),
      ),
    ).rejects.toThrow(/documents_people_photos_need_consent/);
  });
});

describe("site settings", () => {
  it("are changed by the admin only, and the WhatsApp link must be https", async () => {
    await expect(
      as(U.editor, (tx) =>
        tx.query(`UPDATE site_settings SET emergency_mode = false WHERE id = 1`),
      ),
    ).rejects.toThrow(/Only an admin can change site settings/);
    await expect(
      as(U.admin, (tx) =>
        tx.query(`UPDATE site_settings SET whatsapp_url = 'http://x.example' WHERE id = 1`),
      ),
    ).rejects.toThrow(/site_settings_whatsapp_https/);
    await as(U.admin, (tx) =>
      tx.query(
        `UPDATE site_settings SET whatsapp_url = 'https://whatsapp.com/channel/SAMPLE' WHERE id = 1`,
      ),
    );
    const log = await db.query<{ actor_id: string }>(
      `SELECT actor_id FROM audit_log WHERE table_name = 'site_settings' ORDER BY id DESC LIMIT 1`,
    );
    expect(log.rows[0].actor_id).toBe(U.admin);
  });
});

// Promise tracker (migration *_promises).
describe("promises", () => {
  const addPromise = (tx: Transaction, slug: string, extra = "") =>
    tx.query<{ id: string }>(
      `INSERT INTO promises (slug, title, villages, is_sample${extra ? ", " + extra.split("=")[0] : ""})
       VALUES ($1, 'SAMPLE promise', '{bioche}', true${extra ? ", " + extra.split("=")[1] : ""})
       RETURNING id`,
      [slug],
    );

  it("start with the manifesto's promises for every village, all Not started", async () => {
    const res = await db.query<{ village: string; n: number; started: number }>(
      `SELECT v AS village, count(*)::int AS n,
              count(*) FILTER (WHERE status <> 'not_started')::int AS started
       FROM promises, unnest(villages) v WHERE NOT is_sample GROUP BY v ORDER BY v`,
    );
    expect(res.rows).toEqual([
      { village: "colihaut", n: 7, started: 0 },
      { village: "dublanc", n: 10, started: 0 },
      { village: "bioche", n: 4, started: 0 },
    ]);
    const syndicate = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM promises WHERE syndicate`,
    );
    expect(syndicate.rows[0].n).toBe(4);
  });

  it("are changed only by an admin or editor", async () => {
    await as(U.editor, (tx) => addPromise(tx, "sample-by-editor"));
    for (const who of [U.lead, U.treasurer]) {
      await expect(as(who, (tx) => addPromise(tx, `sample-by-${who.slice(-2)}`))).rejects.toThrow(
        /Only an admin or editor can change promises/,
      );
    }
  });

  it("need a reason to be marked Changed, and keep every change in their history", async () => {
    const { rows } = await as(U.editor, (tx) => addPromise(tx, "sample-history"));
    const id = rows[0].id;
    await expect(
      as(U.editor, (tx) => tx.query(`UPDATE promises SET status = 'changed' WHERE id = $1`, [id])),
    ).rejects.toThrow(/promises_changed_needs_reason/);
    await expect(
      as(U.editor, (tx) =>
        tx.query(`UPDATE promises SET status = 'changed', reason = '  ' WHERE id = $1`, [id]),
      ),
    ).rejects.toThrow(/promises_changed_needs_reason/);
    await as(U.editor, (tx) =>
      tx.query(
        `UPDATE promises SET status = 'working_on_it', reason = 'SAMPLE started' WHERE id = $1`,
        [id],
      ),
    );
    // Moving it is not a change to the promise: no history row.
    await as(U.admin, (tx) => tx.query(`UPDATE promises SET position = 5 WHERE id = $1`, [id]));
    await as(U.admin, (tx) =>
      tx.query(
        `UPDATE promises SET status = 'changed', reason = 'SAMPLE now a bigger court',
           title = 'SAMPLE promise, reworded' WHERE id = $1`,
        [id],
      ),
    );
    const history = await db.query<{
      status: string;
      reason: string | null;
      title: string;
      changed_by: string | null;
    }>(
      `SELECT status, reason, title, changed_by FROM promise_changes
       WHERE promise_id = $1 ORDER BY changed_at`,
      [id],
    );
    expect(history.rows).toEqual([
      { status: "not_started", reason: null, title: "SAMPLE promise", changed_by: U.editor },
      {
        status: "working_on_it",
        reason: "SAMPLE started",
        title: "SAMPLE promise",
        changed_by: U.editor,
      },
      {
        status: "changed",
        reason: "SAMPLE now a bigger court",
        title: "SAMPLE promise, reworded",
        changed_by: U.admin,
      },
    ]);
  });

  it("are never deleted, and their history is written by the database only", async () => {
    const { rows } = await as(U.editor, (tx) => addPromise(tx, "sample-kept"));
    const id = rows[0].id;
    for (const who of [U.admin, U.editor]) {
      await expect(
        as(who, (tx) => tx.query(`DELETE FROM promises WHERE id = $1`, [id])),
      ).rejects.toThrow(/A promise is never deleted/);
    }
    await expect(db.query(`DELETE FROM promises WHERE id = $1`, [id])).rejects.toThrow(
      /never deleted/,
    );
    await expect(
      as(U.admin, (tx) =>
        tx.query(
          `INSERT INTO promise_changes (promise_id, status, title) VALUES ($1, 'done', 'SAMPLE')`,
          [id],
        ),
      ),
    ).rejects.toThrow(/history is written by the database only/);
    await expect(
      db.query(`UPDATE promise_changes SET reason = 'x' WHERE promise_id = $1`, [id]),
    ).rejects.toThrow(/append-only/);
    await expect(
      db.query(`DELETE FROM promise_changes WHERE promise_id = $1`, [id]),
    ).rejects.toThrow(/append-only/);
  });

  it("keep to the plans, and Syndicate's promises sit in Dublanc", async () => {
    await expect(
      as(U.editor, (tx) => addPromise(tx, "sample-bad-plan", "plan_slug='no-such-plan'")),
    ).rejects.toThrow(/promises_plan_known/);
    await expect(
      as(U.editor, (tx) => addPromise(tx, "sample-bad-syndicate", "syndicate=true")),
    ).rejects.toThrow(/promises_syndicate_in_dublanc/);
  });
});

describe("past government promises", () => {
  const addPast = (
    tx: Transaction,
    source: { url?: string | null; doc?: string | null },
    saidOn = "2019-07-01",
  ) =>
    tx.query(
      `INSERT INTO past_promises (title, said_by, said_on, source_url, source_document_id, source_label, is_sample)
       VALUES ('SAMPLE promise', 'SAMPLE office', $1, $2, $3, 'SAMPLE source', true)`,
      [saidOn, source.url ?? null, source.doc ?? null],
    );

  it("are accepted only with a source and a date", async () => {
    await as(U.editor, (tx) => addPast(tx, { url: "https://example.com/sample-budget" }));
    await expect(as(U.editor, (tx) => addPast(tx, {}))).rejects.toThrow(
      /past_promises_need_source/,
    );
    await expect(as(U.editor, (tx) => addPast(tx, { url: "not a link" }))).rejects.toThrow(
      /past_promises_source_url_shape/,
    );
    await expect(
      as(U.editor, (tx) =>
        tx.query(
          `INSERT INTO past_promises (title, said_by, source_url, source_label)
           VALUES ('SAMPLE', 'SAMPLE', 'https://example.com', 'SAMPLE')`,
        ),
      ),
    ).rejects.toThrow(/said_on/);
    await expect(
      as(U.editor, (tx) => addPast(tx, { url: "https://example.com/x" }, "2999-01-01")),
    ).rejects.toThrow(/can't be in the future/);
  });

  it("take a document source only when it is a public document", async () => {
    const privateDoc = await as(U.editor, (tx) =>
      tx.query<{ id: string }>(
        `INSERT INTO documents (kind, title, storage_path, mime_type, uploaded_by, updated_at)
         VALUES ('report', 'SAMPLE budget', 'sample/budget.pdf', 'application/pdf', $1, now())
         RETURNING id`,
        [U.editor],
      ),
    );
    const doc = privateDoc.rows[0].id;
    await expect(as(U.editor, (tx) => addPast(tx, { doc }))).rejects.toThrow(
      /source must be a public document/,
    );
    await as(U.editor, (tx) =>
      tx.query(
        `UPDATE documents SET is_public = true, approved_by = $2, approved_at = now() WHERE id = $1`,
        [doc, U.editor],
      ),
    );
    await as(U.editor, (tx) => addPast(tx, { doc }));
  });

  it("are changed only by an admin or editor", async () => {
    await expect(
      as(U.lead, (tx) => addPast(tx, { url: "https://example.com/sample" })),
    ).rejects.toThrow(/Only an admin or editor can change past promises/);
  });
});

describe("news posts' videos", () => {
  it("take only a Facebook video address", async () => {
    const res = await as(U.editor, (tx) => addUpdate(tx, null, U.editor, "sample-video-post"));
    const id = res.rows[0].id;
    const setVideo = (url: string) =>
      as(U.editor, (tx) => tx.query(`UPDATE updates SET video_url = $2 WHERE id = $1`, [id, url]));
    await setVideo("https://www.facebook.com/SamplePage/videos/1234567890/");
    await setVideo("https://fb.watch/AbC123/");
    for (const bad of [
      "http://www.facebook.com/SamplePage/videos/1",
      "https://www.youtube.com/watch?v=abc",
      "https://evil.example/facebook.com/videos/1",
      'https://www.facebook.com/x"><script>',
    ]) {
      await expect(setVideo(bad)).rejects.toThrow(/updates_video_url_facebook/);
    }
  });
});

describe("news sign-ups", () => {
  let n = 0;
  const signUp = (channel: string, contact: string, extra: Record<string, unknown> = {}) => {
    n += 1;
    const cols = [
      "channel",
      "contact",
      "consent_text",
      "token_hash",
      "sender_hash",
      ...Object.keys(extra),
    ];
    const vals = [
      channel,
      contact,
      "SAMPLE consent words",
      `${"t".repeat(40)}${n}`,
      "sample-hash",
      ...Object.values(extra),
    ];
    return db.query<{ id: string; consented_at: Date }>(
      `INSERT INTO subscribers (${cols.join(", ")})
       VALUES (${vals.map((_, i) => `$${i + 1}`).join(", ")}) RETURNING id, consented_at`,
      vals,
    );
  };

  it("keep the shape of an email or WhatsApp number, one row per person", async () => {
    await signUp("email", "sample.one@example.test");
    await signUp("whatsapp", "+17675550101");
    await expect(signUp("email", "Sample.Two@Example.test")).rejects.toThrow(
      /subscribers_contact_shape/,
    );
    await expect(signUp("email", "not-an-email")).rejects.toThrow(/subscribers_contact_shape/);
    await expect(signUp("whatsapp", "767 555 0102")).rejects.toThrow(/subscribers_contact_shape/);
    await expect(signUp("email", "sample.one@example.test")).rejects.toThrow(/unique/i);
  });

  it("need the consent words, stamped by the database's clock, and start unconfirmed", async () => {
    await expect(
      db.query(
        `INSERT INTO subscribers (channel, contact, consent_text, token_hash, sender_hash)
         VALUES ('email', 'sample.three@example.test', ' ', $1, 'h')`,
        ["x".repeat(40)],
      ),
    ).rejects.toThrow(/subscribers_consent_text_present/);
    const res = await signUp("email", "sample.four@example.test", {
      consented_at: "2020-01-01T00:00:00Z",
    });
    expect(res.rows[0].consented_at.getFullYear()).toBeGreaterThan(2020);
    await expect(
      signUp("email", "sample.five@example.test", { confirmed_at: new Date().toISOString() }),
    ).rejects.toThrow(/not confirmed or stopped yet/);
  });

  it("are kept as given: only confirming and stopping happen, once each", async () => {
    const { id } = (await signUp("email", "sample.six@example.test")).rows[0];
    await expect(
      db.query(`UPDATE subscribers SET contact = 'sample.other@example.test' WHERE id = $1`, [id]),
    ).rejects.toThrow(/kept as given/);
    // The email link confirms (no staff actor).
    await db.query(`UPDATE subscribers SET confirmed_at = '2000-01-01' WHERE id = $1`, [id]);
    const row = await db.query<{ confirmed_at: Date }>(
      `SELECT confirmed_at FROM subscribers WHERE id = $1`,
      [id],
    );
    expect(row.rows[0].confirmed_at.getFullYear()).toBeGreaterThan(2000);
    await expect(
      db.query(`UPDATE subscribers SET confirmed_at = NULL WHERE id = $1`, [id]),
    ).rejects.toThrow(/recorded once/);
    await db.query(`UPDATE subscribers SET stopped_at = now() WHERE id = $1`, [id]);
    await expect(
      db.query(`UPDATE subscribers SET stopped_at = NULL WHERE id = $1`, [id]),
    ).rejects.toThrow(/was stopped/);
  });

  it("have a WhatsApp number confirmed by an admin only, and stopped for someone by an admin only", async () => {
    const { id } = (await signUp("whatsapp", "+17675550103")).rows[0];
    await expect(
      db.query(`UPDATE subscribers SET confirmed_at = now() WHERE id = $1`, [id]),
    ).rejects.toThrow(/Only an admin confirms a WhatsApp number/);
    await expect(
      as(U.editor, (tx) =>
        tx.query(`UPDATE subscribers SET confirmed_at = now() WHERE id = $1`, [id]),
      ),
    ).rejects.toThrow(/Only an admin confirms/);
    await as(U.admin, (tx) =>
      tx.query(`UPDATE subscribers SET confirmed_at = now() WHERE id = $1`, [id]),
    );
    await expect(
      as(U.editor, (tx) =>
        tx.query(`UPDATE subscribers SET stopped_at = now() WHERE id = $1`, [id]),
      ),
    ).rejects.toThrow(/Only an admin can stop/);
    await as(U.admin, (tx) =>
      tx.query(`UPDATE subscribers SET stopped_at = now() WHERE id = $1`, [id]),
    );
  });

  it("are deleted only by the admin (or the site itself, replacing an old sign-up)", async () => {
    const { id } = (await signUp("email", "sample.seven@example.test")).rows[0];
    await expect(
      as(U.editor, (tx) => tx.query(`DELETE FROM subscribers WHERE id = $1`, [id])),
    ).rejects.toThrow(/Only an admin can delete/);
    await as(U.admin, (tx) => tx.query(`DELETE FROM subscribers WHERE id = $1`, [id]));
    const { id: id2 } = (await signUp("email", "sample.eight@example.test")).rows[0];
    await db.query(`DELETE FROM subscribers WHERE id = $1`, [id2]);
  });

  it("are closed to the browser roles", async () => {
    const grants = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM information_schema.role_table_grants
       WHERE table_name = 'subscribers' AND grantee IN ('anon', 'authenticated')`,
    );
    expect(grants.rows[0].n).toBe(0);
  });
});

describe("events calendar (*_events_calendar migration)", () => {
  const submit = (slug: string, extra = "") =>
    db.query<{ id: string; approved: boolean; submitted_at: Date }>(
      `INSERT INTO events (slug, title, type, starts_at, place, organiser, submitted_by_name,
                           submitted_contact, submitted_at, sender_hash, updated_at${extra ? ", " + extra.split("=")[0] : ""})
       VALUES ($1, 'SAMPLE sent in', 'sport', now() + interval '3 days', 'SAMPLE place',
               'SAMPLE club', 'SAMPLE Sender', '767 555 0100', '2000-01-01', 'hash', now()
               ${extra ? ", " + extra.split("=")[1] : ""})
       RETURNING id, approved, submitted_at`,
      [slug],
    );

  it("takes a public submission hidden, stamped by the database clock", async () => {
    const { rows } = await submit("sample-sent-in");
    expect(rows[0].approved).toBe(false);
    expect(new Date(rows[0].submitted_at).getFullYear()).toBeGreaterThan(2000);
  });

  it("never takes a submission already approved, SAMPLE or with a recap", async () => {
    await expect(submit("sample-sent-approved", "approved=true")).rejects.toThrow(/waits, hidden/);
    await expect(submit("sample-sent-sample", "is_sample=true")).rejects.toThrow(/waits, hidden/);
    await expect(submit("sample-sent-recap", "recap='Hacked'")).rejects.toThrow(/waits, hidden/);
  });

  it("needs who sent it and how to reach them", async () => {
    await expect(
      db.query(
        `INSERT INTO events (slug, title, type, starts_at, place, organiser, submitted_by_name,
                             submitted_at, sender_hash, updated_at)
         VALUES ('sample-sent-nocontact', 'SAMPLE', 'sport', now(), 'SAMPLE', 'SAMPLE',
                 'SAMPLE Sender', now(), 'hash', now())`,
      ),
    ).rejects.toThrow(/events_submission_complete/);
  });

  it("keeps who sent it as sent, while staff correct and approve the event", async () => {
    const { rows } = await submit("sample-sent-edit");
    const id = rows[0].id;
    await expect(
      as(U.editor, (tx) =>
        tx.query(`UPDATE events SET submitted_contact = 'other' WHERE id = $1`, [id]),
      ),
    ).rejects.toThrow(/kept as sent/);
    // Approving records the acting editor, whatever approved_by says.
    await as(U.editor, (tx) =>
      tx.query(
        `UPDATE events SET title = 'SAMPLE corrected', approved = true, approved_by = $2
         WHERE id = $1`,
        [id, U.admin],
      ),
    );
    const after = await db.query<{ approved_by: string; title: string }>(
      `SELECT approved_by, title FROM events WHERE id = $1`,
      [id],
    );
    expect(after.rows[0]).toEqual({ approved_by: U.editor, title: "SAMPLE corrected" });
  });

  it("is only for the public: staff can't file an event as sent in by someone", async () => {
    await expect(
      as(U.editor, (tx) =>
        tx.query(
          `INSERT INTO events (slug, title, type, starts_at, place, organiser, submitted_by_name,
                               submitted_contact, submitted_at, sender_hash, updated_at)
           VALUES ('sample-staff-sent', 'SAMPLE', 'sport', now(), 'SAMPLE', 'SAMPLE',
                   'SAMPLE Sender', '767 555 0100', now(), 'hash', now())`,
        ),
      ),
    ).rejects.toThrow(/for the public/);
  });

  it("keeps the submit page's address free", async () => {
    await expect(
      db.query(
        `INSERT INTO events (slug, title, type, starts_at, place, organiser, updated_at)
         VALUES ('submit', 'SAMPLE', 'sport', now(), 'SAMPLE', 'SAMPLE', now())`,
      ),
    ).rejects.toThrow(/events_slug_not_reserved/);
  });

  it("closes the sender's details to the browser, but not the date-to-confirm flag", async () => {
    for (const column of ["submitted_contact", "submitted_note", "submitted_at", "sender_hash"]) {
      await expect(
        db.transaction(async (tx) => {
          await tx.query(`SET LOCAL ROLE anon`);
          return tx.query(`SELECT ${column} FROM events`);
        }),
      ).rejects.toThrow(/permission denied/);
    }
    await db.transaction(async (tx) => {
      await tx.query(`SET LOCAL ROLE anon`);
      await tx.query(`SELECT date_to_confirm FROM events`);
    });
  });

  it("lets editors, not project leads, add photos to an event", async () => {
    const { rows } = await submit("sample-sent-photos");
    const event = rows[0].id;
    const addEventPhoto = (tx: Transaction, by: string, path: string) =>
      tx.query(
        `INSERT INTO documents (kind, title, storage_path, mime_type, event_id, uploaded_by, updated_at)
         VALUES ('photo', 'SAMPLE photo', $1, 'image/jpeg', $2, $3, now())`,
        [path, event, by],
      );
    await as(U.editor, (tx) => addEventPhoto(tx, U.editor, "photos/events/sample-1.jpg"));
    await expect(
      as(U.lead, (tx) => addEventPhoto(tx, U.lead, "photos/events/sample-2.jpg")),
    ).rejects.toThrow(/their own projects/);
    await expect(
      as(U.editor, (tx) =>
        tx.query(
          `INSERT INTO documents (kind, title, storage_path, mime_type, event_id, uploaded_by, updated_at)
           VALUES ('other', 'SAMPLE file', 'files/sample.pdf', 'application/pdf', $1, $2, now())`,
          [event, U.editor],
        ),
      ),
    ).rejects.toThrow(/documents_event_photos_only/);
  });
});
