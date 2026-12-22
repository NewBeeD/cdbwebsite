-- Money safety and data rules, enforced inside the database.
--
-- Prisma connects as a role that bypasses row-level security, so every rule that matters
-- lives here as a CHECK constraint or a trigger, which apply to every role, including the
-- table owner. (Only a superuser disabling triggers can get past them; don't do that.)
--
-- Contents
--   1. Helpers (who is acting, role checks, public donor names)
--   2. CHECK constraints
--   3. Transactions: append-only, the single pending -> approved change, no self-approval,
--      Fund entries approved by a board member, corrections
--   4. Reconciliations: append-only, two different people
--   5. Audit log: append-only, written by triggers on every other table
--   6. Grants and row-level security for anything the browser can reach through Supabase

-- ---------------------------------------------------------------------------
-- 1. Helpers
-- ---------------------------------------------------------------------------

-- The app user behind the current statement. The server sets it per transaction with
--   SELECT set_config('app.user_id', '<uuid>', true);
-- (see lib/db.ts withActor). Requests that come straight from the browser through Supabase
-- carry the signed-in user's id in the JWT instead.
CREATE FUNCTION public.app_actor_id() RETURNS uuid
LANGUAGE plpgsql STABLE
SET search_path = pg_catalog
AS $$
DECLARE
  v text := nullif(current_setting('app.user_id', true), '');
BEGIN
  IF v IS NULL THEN
    v := nullif(current_setting('request.jwt.claims', true), '')::json ->> 'sub';
  END IF;
  RETURN v::uuid;
EXCEPTION WHEN others THEN
  RETURN NULL;
END;
$$;

-- True when the user exists, is active and holds at least one of the given roles.
CREATE FUNCTION public.user_has_any_role(p_user uuid, p_roles public.user_role[]) RETURNS boolean
LANGUAGE sql STABLE
SET search_path = pg_catalog
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users u
    WHERE u.id = p_user AND u.active AND u.roles && p_roles
  );
$$;

-- The name to show in public for a donor: their name only while a "name" consent is active.
CREATE FUNCTION public.donor_display_name(p_donor uuid) RETURNS text
LANGUAGE sql STABLE
SET search_path = pg_catalog
AS $$
  SELECT CASE
    WHEN p_donor IS NULL THEN 'Anonymous donor'
    WHEN EXISTS (
      SELECT 1 FROM public.consents c
      WHERE c.donor_id = p_donor
        AND c.purpose = 'name'
        AND c.given_on <= current_date
        AND (c.withdrawn_on IS NULL OR c.withdrawn_on > current_date)
    ) THEN (SELECT d.name FROM public.donors d WHERE d.id = p_donor)
    ELSE 'Anonymous donor'
  END;
$$;

-- ---------------------------------------------------------------------------
-- 2. CHECK constraints
-- ---------------------------------------------------------------------------

ALTER TABLE public.site_settings
  ADD CONSTRAINT site_settings_single_row CHECK (id = 1),
  ADD CONSTRAINT site_settings_emergency_needs_message
    CHECK (NOT emergency_mode OR length(btrim(coalesce(emergency_message, ''))) > 0);

INSERT INTO public.site_settings (id, emergency_mode, emergency_message, updated_at)
VALUES (1, false, NULL, now());

ALTER TABLE public.projects
  ADD CONSTRAINT projects_has_village CHECK (cardinality(villages) >= 1),
  ADD CONSTRAINT projects_on_hold_has_reason
    CHECK (status <> 'on_hold' OR length(btrim(coalesce(hold_reason, ''))) > 0),
  ADD CONSTRAINT projects_budget_not_negative CHECK (budget_cents IS NULL OR budget_cents >= 0),
  ADD CONSTRAINT projects_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  ADD CONSTRAINT projects_dates_in_order
    CHECK (expected_finish_on IS NULL OR start_on IS NULL OR expected_finish_on >= start_on),
  ADD CONSTRAINT projects_finish_after_start
    CHECK (finished_on IS NULL OR start_on IS NULL OR finished_on >= start_on);

ALTER TABLE public.milestones
  ADD CONSTRAINT milestones_done_has_date CHECK (done = (done_on IS NOT NULL)),
  ADD CONSTRAINT milestones_weight_positive CHECK (weight IS NULL OR weight > 0),
  ADD CONSTRAINT milestones_position_not_negative CHECK (position >= 0);

ALTER TABLE public.advocacy_actions
  ADD CONSTRAINT advocacy_response_after_action
    CHECK (response_on IS NULL OR response_on >= taken_on);

ALTER TABLE public.donors
  ADD CONSTRAINT donors_country_code CHECK (country ~ '^[A-Z]{2}$');

ALTER TABLE public.transactions
  ADD CONSTRAINT tx_amount_not_zero CHECK (amount_cents <> 0),
  -- Only a correction may be negative (it adjusts the entry it corrects).
  ADD CONSTRAINT tx_amount_positive_unless_correction
    CHECK (amount_cents > 0 OR correction_of IS NOT NULL),
  ADD CONSTRAINT tx_fees_not_negative CHECK (fees_cents >= 0),
  ADD CONSTRAINT tx_currency_code CHECK (original_currency ~ '^[A-Z]{3}$'),
  ADD CONSTRAINT tx_fx_rate_positive CHECK (fx_rate > 0),
  ADD CONSTRAINT tx_xcd_is_one_to_one
    CHECK (original_currency <> 'XCD' OR (fx_rate = 1 AND original_amount_minor = amount_cents)),
  -- The EC$ amount must match the original amount at the stated rate (to within rounding).
  ADD CONSTRAINT tx_fx_consistent
    CHECK (abs(amount_cents - round(original_amount_minor * fx_rate))
           <= 1 + abs(original_amount_minor) / 100000),
  ADD CONSTRAINT tx_restricted_names_project
    CHECK (bucket <> 'restricted' OR project_id IS NOT NULL),
  ADD CONSTRAINT tx_in_kind_is_estimate CHECK (method <> 'in_kind' OR is_estimate),
  ADD CONSTRAINT tx_donor_only_on_money_in CHECK (direction = 'in' OR donor_id IS NULL),
  ADD CONSTRAINT tx_category_only_on_money_out CHECK (direction = 'out' OR category IS NULL),
  ADD CONSTRAINT tx_workers_counted
    CHECK (payee_kind IS DISTINCT FROM 'workers' OR (workers_count IS NOT NULL AND workers_count > 0)),
  ADD CONSTRAINT tx_workers_count_positive CHECK (workers_count IS NULL OR workers_count > 0),
  ADD CONSTRAINT tx_work_days_positive CHECK (work_days IS NULL OR work_days > 0),
  ADD CONSTRAINT tx_not_own_correction CHECK (correction_of IS NULL OR correction_of <> id),
  ADD CONSTRAINT tx_approval_fields_match_status CHECK (
    (status = 'pending' AND approved_by IS NULL AND approved_at IS NULL)
    OR (status = 'approved' AND approved_by IS NOT NULL AND approved_at IS NOT NULL)
  ),
  ADD CONSTRAINT tx_no_self_approval CHECK (approved_by IS NULL OR approved_by <> created_by),
  ADD CONSTRAINT tx_description_not_blank CHECK (length(btrim(description)) > 0);

ALTER TABLE public.reconciliations
  ADD CONSTRAINT rec_month_is_first_day CHECK (extract(day FROM month) = 1),
  ADD CONSTRAINT rec_difference_is_bank_minus_book
    CHECK (difference_cents = bank_balance_cents - book_balance_cents),
  ADD CONSTRAINT rec_difference_explained
    CHECK (difference_cents = 0 OR length(btrim(coalesce(explanation, ''))) > 0),
  ADD CONSTRAINT rec_two_people CHECK (prepared_by <> checked_by);

ALTER TABLE public.consents
  ADD CONSTRAINT consents_withdrawn_after_given
    CHECK (withdrawn_on IS NULL OR withdrawn_on >= given_on);

ALTER TABLE public.updates
  ADD CONSTRAINT updates_published_has_date
    CHECK (status <> 'published' OR published_at IS NOT NULL),
  ADD CONSTRAINT updates_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

ALTER TABLE public.events
  ADD CONSTRAINT events_end_after_start CHECK (ends_at IS NULL OR ends_at >= starts_at),
  ADD CONSTRAINT events_approval_has_approver CHECK (approved = (approved_by IS NOT NULL)),
  ADD CONSTRAINT events_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

-- Bank statements are never public. An original receipt is never public: only an approved,
-- redacted copy (one that points at its original) may be.
ALTER TABLE public.documents
  ADD CONSTRAINT documents_public_needs_approval
    CHECK (NOT is_public OR (approved_by IS NOT NULL AND approved_at IS NOT NULL)),
  ADD CONSTRAINT documents_statements_private CHECK (NOT (is_public AND kind = 'bank_statement')),
  ADD CONSTRAINT documents_receipts_redacted_before_public
    CHECK (NOT (is_public AND kind = 'receipt' AND redacted_from IS NULL)),
  ADD CONSTRAINT documents_not_own_redaction CHECK (redacted_from IS NULL OR redacted_from <> id);

-- ---------------------------------------------------------------------------
-- 3. Transactions
-- ---------------------------------------------------------------------------

CREATE FUNCTION public.transactions_before_insert() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
  original public.transactions%ROWTYPE;
BEGIN
  IF NEW.status <> 'pending' OR NEW.approved_by IS NOT NULL OR NEW.approved_at IS NOT NULL THEN
    RAISE EXCEPTION 'New money entries must start as pending, without an approver'
      USING ERRCODE = 'check_violation',
            HINT = 'Approve it afterwards, as a different person.';
  END IF;

  IF NOT public.user_has_any_role(NEW.created_by, ARRAY['admin', 'treasurer']::public.user_role[]) THEN
    RAISE EXCEPTION 'Only an active admin or treasurer can add money entries'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF NEW.correction_of IS NOT NULL THEN
    SELECT * INTO original FROM public.transactions WHERE id = NEW.correction_of;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'The entry being corrected does not exist'
        USING ERRCODE = 'foreign_key_violation';
    END IF;
    IF original.bucket <> NEW.bucket OR original.direction <> NEW.direction THEN
      RAISE EXCEPTION 'A correction must be in the same bucket and direction as the entry it corrects'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE FUNCTION public.transactions_before_update() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  IF OLD.status <> 'pending' OR NEW.status <> 'approved' THEN
    RAISE EXCEPTION 'Money entries cannot be changed. Add a correction entry instead'
      USING ERRCODE = 'restrict_violation',
            HINT = 'The only allowed change is approving a pending entry.';
  END IF;

  IF (to_jsonb(NEW) - ARRAY['status', 'approved_by', 'approved_at'])
     IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['status', 'approved_by', 'approved_at']) THEN
    RAISE EXCEPTION 'Approving an entry may only set status, approved_by and approved_at'
      USING ERRCODE = 'restrict_violation';
  END IF;

  IF NEW.approved_by IS NULL THEN
    RAISE EXCEPTION 'An approval must name the approver' USING ERRCODE = 'not_null_violation';
  END IF;

  IF NEW.approved_by = OLD.created_by THEN
    RAISE EXCEPTION 'Nobody can approve an entry they created'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NOT public.user_has_any_role(
       NEW.approved_by, ARRAY['admin', 'treasurer', 'reviewer', 'board_member']::public.user_role[]) THEN
    RAISE EXCEPTION 'Only an active admin, treasurer, reviewer or board member can approve money entries'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF OLD.bucket = 'fund'
     AND NOT public.user_has_any_role(NEW.approved_by, ARRAY['board_member']::public.user_role[]) THEN
    RAISE EXCEPTION 'Fund entries must be approved by a Fund board member'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  -- The approval time is the database's clock, so it can't be back-dated.
  NEW.approved_at := now();
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.reject_change() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  RAISE EXCEPTION '% is append-only: % is not allowed', TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'restrict_violation',
          HINT = 'Add a new entry instead (for money, a correction entry).';
END;
$$;

CREATE TRIGGER transactions_before_insert
  BEFORE INSERT ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION public.transactions_before_insert();

CREATE TRIGGER transactions_before_update
  BEFORE UPDATE ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION public.transactions_before_update();

CREATE TRIGGER transactions_no_delete
  BEFORE DELETE ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION public.reject_change();

CREATE TRIGGER transactions_no_truncate
  BEFORE TRUNCATE ON public.transactions
  FOR EACH STATEMENT EXECUTE FUNCTION public.reject_change();

-- ---------------------------------------------------------------------------
-- 4. Reconciliations
-- ---------------------------------------------------------------------------

CREATE FUNCTION public.reconciliations_before_insert() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  IF NOT public.user_has_any_role(NEW.prepared_by, ARRAY['admin', 'treasurer']::public.user_role[]) THEN
    RAISE EXCEPTION 'Only an active admin or treasurer can prepare a reconciliation'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT public.user_has_any_role(
       NEW.checked_by, ARRAY['admin', 'treasurer', 'reviewer', 'board_member']::public.user_role[]) THEN
    RAISE EXCEPTION 'Only an active admin, treasurer, reviewer or board member can check a reconciliation'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NEW.bucket = 'fund'
     AND NOT public.user_has_any_role(NEW.checked_by, ARRAY['board_member']::public.user_role[]) THEN
    RAISE EXCEPTION 'Fund reconciliations must be checked by a Fund board member'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  NEW.checked_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER reconciliations_before_insert
  BEFORE INSERT ON public.reconciliations
  FOR EACH ROW EXECUTE FUNCTION public.reconciliations_before_insert();

CREATE TRIGGER reconciliations_no_update
  BEFORE UPDATE OR DELETE ON public.reconciliations
  FOR EACH ROW EXECUTE FUNCTION public.reject_change();

CREATE TRIGGER reconciliations_no_truncate
  BEFORE TRUNCATE ON public.reconciliations
  FOR EACH STATEMENT EXECUTE FUNCTION public.reject_change();

-- ---------------------------------------------------------------------------
-- 5. Audit log
-- ---------------------------------------------------------------------------

-- SECURITY DEFINER so a change made through Supabase (as a browser user, who has no rights
-- on audit_log) is still recorded.
CREATE FUNCTION public.write_audit_log() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  old_row jsonb := CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) END;
  new_row jsonb := CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW) END;
BEGIN
  INSERT INTO public.audit_log (at, table_name, row_id, action, actor_id, db_role, old_data, new_data)
  VALUES (
    clock_timestamp(),
    TG_TABLE_NAME,
    coalesce(new_row ->> 'id', old_row ->> 'id'),
    TG_OP,
    public.app_actor_id(),
    session_user || CASE WHEN current_user <> session_user THEN '/' || current_user ELSE '' END,
    old_row,
    new_row
  );
  RETURN NULL;
END;
$$;

CREATE TRIGGER audit_log_no_change
  BEFORE UPDATE OR DELETE ON public.audit_log
  FOR EACH ROW EXECUTE FUNCTION public.reject_change();

CREATE TRIGGER audit_log_no_truncate
  BEFORE TRUNCATE ON public.audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION public.reject_change();

-- Attach the audit trigger to every table that changes. New tables in later migrations must
-- add it too (a unit test checks that every table has one).
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'users', 'site_settings', 'projects', 'milestones', 'advocacy_actions', 'donors',
    'transactions', 'reconciliations', 'consents', 'updates', 'events', 'documents'
  ] LOOP
    EXECUTE format(
      'CREATE TRIGGER %I AFTER INSERT OR UPDATE OR DELETE ON public.%I
         FOR EACH ROW EXECUTE FUNCTION public.write_audit_log()',
      t || '_audit', t);
  END LOOP;
END;
$$;

-- ---------------------------------------------------------------------------
-- 6. Grants and row-level security
-- ---------------------------------------------------------------------------
-- The site reads and writes through the server (Prisma). The browser's Supabase client
-- (roles anon and authenticated) gets read-only access to plainly public content and nothing
-- else: no money, donors, consents, documents, users or audit log. Money pages are rendered
-- on the server from approved entries only.

-- Supabase creates these roles. Create them elsewhere (local tests) so this file runs anywhere.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN;
  END IF;
END;
$$;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon, authenticated;

-- Supabase grants new tables to anon/authenticated by default. Stop that, so a table added
-- later is closed until a migration opens it on purpose.
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated;

-- Row-level security on every table, including Prisma's own migrations table.
DO $$
DECLARE
  t text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END;
$$;

GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT ON public.projects, public.milestones, public.advocacy_actions, public.site_settings
  TO anon, authenticated;
CREATE POLICY projects_public_read ON public.projects FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY milestones_public_read ON public.milestones FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY advocacy_public_read ON public.advocacy_actions FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY site_settings_public_read ON public.site_settings FOR SELECT TO anon, authenticated USING (true);

GRANT SELECT ON public.updates TO anon, authenticated;
CREATE POLICY updates_public_read ON public.updates FOR SELECT TO anon, authenticated
  USING (status = 'published' AND published_at <= now());

-- Events: approved ones only, and never who submitted it or who approved it.
GRANT SELECT (id, slug, title, description, type, starts_at, ends_at, place, village, audience,
              organiser, contact_name, contact_phone, is_free, approved, recap, is_sample,
              created_at, updated_at)
  ON public.events TO anon, authenticated;
CREATE POLICY events_public_read ON public.events FOR SELECT TO anon, authenticated
  USING (approved);
