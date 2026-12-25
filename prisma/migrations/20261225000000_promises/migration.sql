-- Promise tracker (Prompt 7.2; plan, section 6: "What I said vs. what's happened").
--
--   * promises: every promise from the manifesto, linked to a plan, villages (none = the
--     whole constituency) and a project, with a status: Not started / Working on it /
--     Advocating / Done / Changed. Changed always says why.
--   * promise_changes: the public history of every promise, written ONLY by the database
--     (a trigger on promises), never changed or deleted. Each row is the promise as it
--     stood after a change (status, reason, wording), so nothing is changed quietly.
--     A promise is never deleted: when one is dropped, it is marked Changed, with the reason.
--   * past_promises: the optional factual record of past government promises for the
--     constituency. An entry is accepted only with a date and a source (a web link or a
--     public document). No opinions, just the record.
--
-- Admin or editor only (content_editors_only). Server-only, like every new table.
-- Part A matches the Prisma schema (prisma migrate diff). Part B is hand-written: the rules,
-- the history, the audit triggers and (no) browser access. Part C adds the promises of
-- "Our four communities" from the Draft Manifesto (25 Nov 2026), all Not started.

-- ===========================================================================
-- A. Tables
-- ===========================================================================
-- CreateEnum
CREATE TYPE "promise_status" AS ENUM ('not_started', 'working_on_it', 'advocating', 'done', 'changed');

-- CreateTable
CREATE TABLE "promises" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "detail" TEXT,
    "plan_slug" TEXT,
    "villages" "village"[] DEFAULT ARRAY[]::"village"[],
    "syndicate" BOOLEAN NOT NULL DEFAULT false,
    "project_id" UUID,
    "status" "promise_status" NOT NULL DEFAULT 'not_started',
    "reason" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "is_sample" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,

    CONSTRAINT "promises_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promise_changes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "promise_id" UUID NOT NULL,
    "changed_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "promise_status" NOT NULL,
    "reason" TEXT,
    "title" TEXT NOT NULL,
    "detail" TEXT,
    "changed_by" UUID,

    CONSTRAINT "promise_changes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "past_promises" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "title" TEXT NOT NULL,
    "said_by" TEXT NOT NULL,
    "said_on" DATE NOT NULL,
    "villages" "village"[] DEFAULT ARRAY[]::"village"[],
    "source_url" TEXT,
    "source_document_id" UUID,
    "source_label" TEXT NOT NULL,
    "note" TEXT,
    "is_sample" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,

    CONSTRAINT "past_promises_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "promises_slug_key" ON "promises"("slug");

-- CreateIndex
CREATE INDEX "promises_position_idx" ON "promises"("position");

-- CreateIndex
CREATE INDEX "promises_project_id_idx" ON "promises"("project_id");

-- CreateIndex
CREATE INDEX "promise_changes_promise_id_changed_at_idx" ON "promise_changes"("promise_id", "changed_at");

-- CreateIndex
CREATE INDEX "past_promises_said_on_idx" ON "past_promises"("said_on");

-- AddForeignKey
ALTER TABLE "promises" ADD CONSTRAINT "promises_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promise_changes" ADD CONSTRAINT "promise_changes_promise_id_fkey" FOREIGN KEY ("promise_id") REFERENCES "promises"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "past_promises" ADD CONSTRAINT "past_promises_source_document_id_fkey" FOREIGN KEY ("source_document_id") REFERENCES "documents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ===========================================================================
-- B. Rules (hand-written; sizes match lib/promises.ts)
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- Promises
-- ---------------------------------------------------------------------------
ALTER TABLE public.promises
  -- No villages = the whole constituency (a CHECK, so Prisma's list column stays as it is).
  ADD CONSTRAINT promises_villages_present CHECK (villages IS NOT NULL),
  ADD CONSTRAINT promises_slug_shape CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) <= 80),
  ADD CONSTRAINT promises_title_present CHECK (btrim(title) <> '' AND char_length(title) <= 200),
  ADD CONSTRAINT promises_detail_size CHECK (detail IS NULL OR char_length(detail) <= 1000),
  ADD CONSTRAINT promises_reason_size CHECK (reason IS NULL OR char_length(reason) <= 1000),
  -- Changed always says why, in public.
  ADD CONSTRAINT promises_changed_needs_reason
    CHECK (status <> 'changed' OR nullif(btrim(reason), '') IS NOT NULL),
  -- One of the manifesto's eight plans (lib/manifesto.ts PLAN_SLUGS; these never change).
  ADD CONSTRAINT promises_plan_known CHECK (plan_slug IS NULL OR plan_slug IN (
    'roads-water-and-power', 'fishing-and-farming', 'youth-and-sport', 'care-for-elders',
    'tourism', 'quarry-partnership', 'community-life', 'constituency-development-fund')),
  -- Syndicate is part of Dublanc on the site's map.
  ADD CONSTRAINT promises_syndicate_in_dublanc
    CHECK (NOT syndicate OR 'dublanc' = ANY (villages)),
  ADD CONSTRAINT promises_position_sane CHECK (position BETWEEN 0 AND 10000);

CREATE TRIGGER promises_editors_only
  BEFORE INSERT OR UPDATE OR DELETE ON public.promises
  FOR EACH ROW EXECUTE FUNCTION public.content_editors_only();

-- A promise is never deleted, by anyone: its history must stay. Mark it Changed instead.
CREATE FUNCTION public.promises_never_deleted() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  RAISE EXCEPTION 'A promise is never deleted: mark it Changed and say why'
    USING ERRCODE = 'restrict_violation';
END;
$$;

CREATE TRIGGER promises_never_deleted
  BEFORE DELETE ON public.promises
  FOR EACH ROW EXECUTE FUNCTION public.promises_never_deleted();

CREATE TRIGGER promises_no_truncate
  BEFORE TRUNCATE ON public.promises
  FOR EACH STATEMENT EXECUTE FUNCTION public.promises_never_deleted();

-- The history: the promise as it stands after it is added, and after every change to its
-- status, reason or wording. Moving it (order, plan, villages, project) is not a change to
-- the promise itself; the audit log still records that.
CREATE FUNCTION public.promises_record_change() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  IF TG_OP = 'INSERT'
     OR NEW.status IS DISTINCT FROM OLD.status
     OR NEW.reason IS DISTINCT FROM OLD.reason
     OR NEW.title IS DISTINCT FROM OLD.title
     OR NEW.detail IS DISTINCT FROM OLD.detail THEN
    INSERT INTO public.promise_changes (promise_id, changed_at, status, reason, title, detail, changed_by)
    VALUES (NEW.id, clock_timestamp(), NEW.status, NEW.reason, NEW.title, NEW.detail,
            public.app_actor_id());
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER promises_record_change
  AFTER INSERT OR UPDATE ON public.promises
  FOR EACH ROW EXECUTE FUNCTION public.promises_record_change();

CREATE TRIGGER promises_audit
  AFTER INSERT OR UPDATE OR DELETE ON public.promises
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

ALTER TABLE public.promises ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.promises FROM anon, authenticated;

-- ---------------------------------------------------------------------------
-- Promise history (append-only, written by the trigger above only)
-- ---------------------------------------------------------------------------
CREATE FUNCTION public.promise_changes_by_database_only() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  -- Depth 1 is a direct insert; the history trigger's own insert runs one level deeper.
  IF pg_trigger_depth() < 2 THEN
    RAISE EXCEPTION 'A promise''s history is written by the database only'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER promise_changes_by_database_only
  BEFORE INSERT ON public.promise_changes
  FOR EACH ROW EXECUTE FUNCTION public.promise_changes_by_database_only();

CREATE TRIGGER promise_changes_no_change
  BEFORE UPDATE OR DELETE ON public.promise_changes
  FOR EACH ROW EXECUTE FUNCTION public.reject_change();

CREATE TRIGGER promise_changes_no_truncate
  BEFORE TRUNCATE ON public.promise_changes
  FOR EACH STATEMENT EXECUTE FUNCTION public.reject_change();

CREATE TRIGGER promise_changes_audit
  AFTER INSERT OR UPDATE OR DELETE ON public.promise_changes
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

ALTER TABLE public.promise_changes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.promise_changes FROM anon, authenticated;

-- ---------------------------------------------------------------------------
-- Past government promises (only with a source and a date)
-- ---------------------------------------------------------------------------
ALTER TABLE public.past_promises
  ADD CONSTRAINT past_promises_villages_present CHECK (villages IS NOT NULL),
  ADD CONSTRAINT past_promises_title_present CHECK (btrim(title) <> '' AND char_length(title) <= 300),
  ADD CONSTRAINT past_promises_said_by_present
    CHECK (btrim(said_by) <> '' AND char_length(said_by) <= 120),
  ADD CONSTRAINT past_promises_source_label_present
    CHECK (btrim(source_label) <> '' AND char_length(source_label) <= 200),
  ADD CONSTRAINT past_promises_note_size CHECK (note IS NULL OR char_length(note) <= 1000),
  -- No source, no entry: a web link or a public document (or both).
  ADD CONSTRAINT past_promises_need_source
    CHECK (source_url IS NOT NULL OR source_document_id IS NOT NULL),
  ADD CONSTRAINT past_promises_source_url_shape
    CHECK (source_url IS NULL OR (source_url ~ '^https?://[^\s]+$' AND char_length(source_url) <= 500)),
  ADD CONSTRAINT past_promises_said_on_sane CHECK (said_on >= DATE '1950-01-01');

-- The date can't be in the future, and a document source is a public document (not a
-- receipt, bank statement or photo).
CREATE FUNCTION public.past_promises_check_source() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  IF NEW.said_on > (now() AT TIME ZONE 'America/Dominica')::date THEN
    RAISE EXCEPTION 'A past promise''s date can''t be in the future'
      USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.source_document_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.documents d
    WHERE d.id = NEW.source_document_id AND d.is_public
      AND d.kind IN ('letter', 'report', 'constitution', 'other')
  ) THEN
    RAISE EXCEPTION 'A past promise''s source must be a public document'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER past_promises_check_source
  BEFORE INSERT OR UPDATE ON public.past_promises
  FOR EACH ROW EXECUTE FUNCTION public.past_promises_check_source();

CREATE TRIGGER past_promises_editors_only
  BEFORE INSERT OR UPDATE OR DELETE ON public.past_promises
  FOR EACH ROW EXECUTE FUNCTION public.content_editors_only();

CREATE TRIGGER past_promises_audit
  AFTER INSERT OR UPDATE OR DELETE ON public.past_promises
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

ALTER TABLE public.past_promises ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.past_promises FROM anon, authenticated;


-- ===========================================================================
-- C. The promises of "Our four communities" (Draft Manifesto, 25 Nov 2026)
-- ===========================================================================
-- In the manifesto's own words and order (they were lib/village-promises.ts). All start as
-- Not started; the admin sets each one's real status. Real content, not SAMPLE.
INSERT INTO public.promises (slug, title, detail, plan_slug, villages, syndicate, position) VALUES
  ('colihaut-river-and-sea-walls', 'Complete the river wall, and push for sea walls for homes at risk', NULL, 'roads-water-and-power', '{colihaut}', false, 100),
  ('colihaut-hurricane-shelter', 'A hurricane shelter for Colihaut', NULL, 'roads-water-and-power', '{colihaut}', false, 110),
  ('colihaut-feeder-roads', 'Fix the farm feeder roads', NULL, 'roads-water-and-power', '{colihaut}', false, 120),
  ('colihaut-school-and-playing-field', 'Fence the primary school and develop the playing field', NULL, 'youth-and-sport', '{colihaut}', false, 130),
  ('colihaut-fishing-sector', 'Build a real fishing sector, with steady online markets', NULL, 'fishing-and-farming', '{colihaut}', false, 140),
  ('colihaut-kachibona-lake', 'Develop and promote Kachibona Lake', NULL, 'tourism', '{colihaut}', false, 150),
  ('colihaut-quarry-partnership', 'A written partnership with the quarries, with local jobs first', NULL, 'quarry-partnership', '{colihaut}', false, 160),
  ('dublanc-jetty-and-landing-site', 'A jetty for Dublanc (long-term goal), and support for the fish landing site', NULL, 'fishing-and-farming', '{dublanc}', false, 200),
  ('dublanc-markets-and-fads', 'Steady markets and FADs through the fisheries cooperatives', NULL, 'fishing-and-farming', '{dublanc}', false, 210),
  ('dublanc-football-and-sport', 'Support for the football club, sport and inter-village competitions', NULL, 'youth-and-sport', '{dublanc}', false, 220),
  ('dublanc-community-bakery', 'The community bakery, creating local jobs', NULL, 'fishing-and-farming', '{dublanc}', false, 230),
  ('dublanc-skills-and-scholarships', 'Skills training and scholarships for our youth', NULL, 'youth-and-sport', '{dublanc}', false, 240),
  ('dublanc-community-centre', 'Rebuild the Dublanc community centre', 'The old boxing plant was turned into our community centre, but it was damaged and never repaired. We will push to rebuild it, so Dublanc once again has a proper place for meetings, events, training and community life.', NULL, '{dublanc}', false, 250),
  ('syndicate-electricity', 'Electricity for Syndicate', 'Giving farmers the option to expand into agro-processing at small, medium or large scale.', 'roads-water-and-power', '{dublanc}', true, 300),
  ('syndicate-roads-and-water', 'Better roads for Syndicate', 'And a steady water supply so farmers don''t lose crops in the dry season.', 'roads-water-and-power', '{dublanc}', true, 310),
  ('syndicate-farmer-support', 'Support for farmers: inputs, tools, training and markets', NULL, 'fishing-and-farming', '{dublanc}', true, 320),
  ('syndicate-online-selling', 'Online selling for Syndicate''s produce', NULL, 'fishing-and-farming', '{dublanc}', true, 330),
  ('bioche-basketball-court', 'Complete the basketball court and develop more recreational spaces', NULL, 'youth-and-sport', '{bioche}', false, 400),
  ('bioche-fishers-and-landing-site', 'Support for fishers and the fish landing site', NULL, 'fishing-and-farming', '{bioche}', false, 410),
  ('bioche-skills-scholarships-jobs', 'Skills training, scholarships and jobs for youth', NULL, 'youth-and-sport', '{bioche}', false, 420),
  ('bioche-elder-care', 'Home visits and care for our elders', NULL, 'care-for-elders', '{bioche}', false, 430);
