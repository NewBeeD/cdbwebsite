-- Hurricane and emergency mode (Prompt 4.4; plan, "Hurricane and emergency mode").
--
--   * emergency_items: what /emergency lists (shelters by village, emergency numbers, road
--     status, water and supply points). Public through the server only; admin or editor.
--   * check_requests: "Check on someone". PRIVATE: only the admin and volunteers read them,
--     never the public, closed to the browser. Kept as sent; a volunteer records the outcome.
--   * Relief: gifts for the project with slug 'relief' always sit in the restricted books.
--
-- Part A matches the Prisma schema (prisma migrate diff). Part B is hand-written: the rules,
-- the audit triggers and (no) browser access.

-- ===========================================================================
-- A. Tables
-- ===========================================================================
-- CreateEnum
CREATE TYPE "emergency_kind" AS ENUM ('shelter', 'phone_number', 'road', 'supply');

-- CreateEnum
CREATE TYPE "emergency_status" AS ENUM ('open', 'limited', 'closed');

-- CreateEnum
CREATE TYPE "check_outcome" AS ENUM ('safe', 'needs_help', 'not_reached');

-- CreateTable
CREATE TABLE "emergency_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "kind" "emergency_kind" NOT NULL,
    "village" "village",
    "position" INTEGER NOT NULL DEFAULT 0,
    "name" TEXT NOT NULL,
    "details" TEXT,
    "phone" TEXT,
    "status" "emergency_status",
    "is_sample" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,

    CONSTRAINT "emergency_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "check_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "person_name" TEXT NOT NULL,
    "village" "village" NOT NULL,
    "whereabouts" TEXT NOT NULL,
    "person_phone" TEXT,
    "requester_name" TEXT NOT NULL,
    "requester_contact" TEXT NOT NULL,
    "relationship" TEXT,
    "note" TEXT,
    "sender_hash" TEXT NOT NULL,
    "outcome" "check_outcome",
    "outcome_note" TEXT,
    "checked_by" UUID,
    "checked_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "check_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "emergency_items_kind_village_position_idx" ON "emergency_items"("kind", "village", "position");

-- CreateIndex
CREATE INDEX "check_requests_sender_hash_created_at_idx" ON "check_requests"("sender_hash", "created_at");

-- CreateIndex
CREATE INDEX "check_requests_outcome_created_at_idx" ON "check_requests"("outcome", "created_at");

-- CreateIndex
CREATE INDEX "check_requests_created_at_idx" ON "check_requests"("created_at");


-- ===========================================================================
-- B. Rules (hand-written)
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- Emergency information (sizes match lib/emergency.ts)
-- ---------------------------------------------------------------------------
ALTER TABLE public.emergency_items
  ADD CONSTRAINT emergency_items_name_present
    CHECK (btrim(name) <> '' AND char_length(name) <= 120),
  ADD CONSTRAINT emergency_items_details_size
    CHECK (details IS NULL OR char_length(details) <= 500),
  ADD CONSTRAINT emergency_items_phone_size CHECK (phone IS NULL OR char_length(phone) <= 40),
  -- A phone number has a number and no open / closed status.
  ADD CONSTRAINT emergency_items_number_shape
    CHECK (kind <> 'phone_number' OR (status IS NULL AND nullif(btrim(phone), '') IS NOT NULL)),
  ADD CONSTRAINT emergency_items_position_sane CHECK (position BETWEEN 0 AND 10000);

-- Admin or editor only (the same rule as projects and events).
CREATE TRIGGER emergency_items_editors_only
  BEFORE INSERT OR UPDATE OR DELETE ON public.emergency_items
  FOR EACH ROW EXECUTE FUNCTION public.content_editors_only();

CREATE TRIGGER emergency_items_audit
  AFTER INSERT OR UPDATE OR DELETE ON public.emergency_items
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

-- Server-only, like every new table: the page reads it through the app.
ALTER TABLE public.emergency_items ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.emergency_items FROM anon, authenticated;

-- ---------------------------------------------------------------------------
-- "Check on someone" requests (private)
-- ---------------------------------------------------------------------------
ALTER TABLE public.check_requests
  ADD CONSTRAINT check_requests_person_name_present
    CHECK (btrim(person_name) <> '' AND char_length(person_name) <= 100),
  ADD CONSTRAINT check_requests_whereabouts_present
    CHECK (btrim(whereabouts) <> '' AND char_length(whereabouts) <= 300),
  ADD CONSTRAINT check_requests_person_phone_size
    CHECK (person_phone IS NULL OR char_length(person_phone) <= 40),
  ADD CONSTRAINT check_requests_requester_name_present
    CHECK (btrim(requester_name) <> '' AND char_length(requester_name) <= 100),
  ADD CONSTRAINT check_requests_requester_contact_present
    CHECK (btrim(requester_contact) <> '' AND char_length(requester_contact) <= 254),
  ADD CONSTRAINT check_requests_relationship_size
    CHECK (relationship IS NULL OR char_length(relationship) <= 60),
  ADD CONSTRAINT check_requests_note_size CHECK (note IS NULL OR char_length(note) <= 1000),
  ADD CONSTRAINT check_requests_outcome_note_size
    CHECK (outcome_note IS NULL OR char_length(outcome_note) <= 1000),
  ADD CONSTRAINT check_requests_sender_hash_present CHECK (sender_hash <> ''),
  -- An outcome always says who recorded it and when.
  ADD CONSTRAINT check_requests_outcome_signed
    CHECK ((outcome IS NULL) = (checked_by IS NULL) AND (outcome IS NULL) = (checked_at IS NULL));

-- May this person read and answer check requests? An active admin or volunteer.
CREATE FUNCTION public.user_may_answer_checks(p_user uuid) RETURNS boolean
LANGUAGE plpgsql STABLE
SET search_path = pg_catalog
AS $$
BEGIN
  RETURN public.user_has_any_role(p_user, ARRAY['admin', 'volunteer']::public.user_role[]);
END;
$$;

-- A new request arrives unanswered.
CREATE FUNCTION public.check_requests_guard_insert() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  IF NEW.outcome IS NOT NULL OR NEW.checked_by IS NOT NULL OR NEW.checked_at IS NOT NULL
     OR NEW.outcome_note IS NOT NULL THEN
    RAISE EXCEPTION 'A new check request has no outcome yet'
      USING ERRCODE = 'check_violation';
  END IF;
  NEW.created_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER check_requests_guard_insert
  BEFORE INSERT ON public.check_requests
  FOR EACH ROW EXECUTE FUNCTION public.check_requests_guard_insert();

-- The request stays as the family sent it. Only the outcome may change, by an admin or a
-- volunteer, who is recorded as the one who checked (at the database's clock). An outcome
-- can be updated (not reached, then safe) but never taken away.
CREATE FUNCTION public.check_requests_guard_update() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
  v_actor uuid := public.app_actor_id();
  v_by uuid;
BEGIN
  IF (to_jsonb(NEW) - ARRAY['outcome', 'outcome_note', 'checked_by', 'checked_at'])
     IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['outcome', 'outcome_note', 'checked_by', 'checked_at']) THEN
    RAISE EXCEPTION 'A check request is kept as sent; only its outcome can be recorded'
      USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.outcome IS NULL THEN
    RAISE EXCEPTION 'Choose an outcome: safe, needs help, or not reached yet'
      USING ERRCODE = 'check_violation';
  END IF;
  v_by := coalesce(v_actor, NEW.checked_by);
  IF NOT public.user_may_answer_checks(v_by) THEN
    RAISE EXCEPTION 'Only an admin or volunteer can answer check requests'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  NEW.checked_by := v_by;
  NEW.checked_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER check_requests_guard_update
  BEFORE UPDATE ON public.check_requests
  FOR EACH ROW EXECUTE FUNCTION public.check_requests_guard_update();

-- Deleting (once the emergency is over, or for a "forget me" request): the admin only.
CREATE FUNCTION public.check_requests_guard_delete() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  IF public.app_actor_id() IS NOT NULL
     AND NOT public.user_has_any_role(public.app_actor_id(), ARRAY['admin']::public.user_role[]) THEN
    RAISE EXCEPTION 'Only an admin can delete check requests'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN OLD;
END;
$$;

CREATE TRIGGER check_requests_guard_delete
  BEFORE DELETE ON public.check_requests
  FOR EACH ROW EXECUTE FUNCTION public.check_requests_guard_delete();

CREATE TRIGGER check_requests_audit
  AFTER INSERT OR UPDATE OR DELETE ON public.check_requests
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

-- Private: row-level security on, and no grants to the browser roles.
ALTER TABLE public.check_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.check_requests FROM anon, authenticated;

REVOKE ALL ON FUNCTION public.user_may_answer_checks(uuid) FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Relief money: its own restricted books
-- ---------------------------------------------------------------------------
-- The Relief project (slug 'relief', set up from /admin/emergency) keeps its money in the
-- restricted books, and every entry for it is a restricted entry.
ALTER TABLE public.projects
  ADD CONSTRAINT projects_relief_restricted CHECK (slug <> 'relief' OR bucket = 'restricted');

CREATE FUNCTION public.transactions_relief_restricted() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  IF NEW.project_id IS NOT NULL AND NEW.bucket <> 'restricted' AND EXISTS (
    SELECT 1 FROM public.projects p WHERE p.id = NEW.project_id AND p.slug = 'relief'
  ) THEN
    RAISE EXCEPTION 'Relief money goes in the restricted books'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER transactions_relief_restricted
  BEFORE INSERT ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION public.transactions_relief_restricted();
