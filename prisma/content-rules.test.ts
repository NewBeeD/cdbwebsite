/**
 * The content admin's rules (migration *_content_admin), proved inside the database: who may
 * change projects, milestones, posts, photos, events and site settings, whatever the app does.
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
