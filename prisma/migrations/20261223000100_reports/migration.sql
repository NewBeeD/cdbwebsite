-- Monthly reports (Prompt 4.3): the full PDF report and the one-page notice-board summary,
-- made from approved money only and saved as documents. They are the public record of a
-- month, so once saved they are never changed or deleted: a newer version is a new row.

-- ===========================================================================
-- A. Tables and columns (as Prisma generates them)
-- ===========================================================================

CREATE TYPE "report_format" AS ENUM ('full', 'summary');

ALTER TABLE "documents" ADD COLUMN "report_books" TEXT,
ADD COLUMN "report_month" DATE,
ADD COLUMN "report_format" "report_format";

CREATE INDEX "documents_report_books_report_month_idx" ON "documents"("report_books", "report_month");

-- ===========================================================================
-- B. Rules (hand-written)
-- ===========================================================================

-- A generated report names its books, month and layout (all three, and only on a report),
-- is a PDF, and belongs to no entry, project or post. The books are the Every Dollar scopes
-- (lib/every-dollar.ts SCOPES).
ALTER TABLE public.documents
  ADD CONSTRAINT documents_report_fields CHECK (
    (report_books IS NULL AND report_month IS NULL AND report_format IS NULL)
    OR (kind = 'report' AND report_books IS NOT NULL AND report_month IS NOT NULL
        AND report_format IS NOT NULL AND mime_type = 'application/pdf'
        AND transaction_id IS NULL AND project_id IS NULL AND update_id IS NULL
        AND redacted_from IS NULL)
  ),
  ADD CONSTRAINT documents_report_books_known CHECK (
    report_books IS NULL
    OR report_books IN ('campaign-and-gifts', 'campaign', 'restricted', 'fund')
  ),
  ADD CONSTRAINT documents_report_month_first_day CHECK (
    report_month IS NULL OR extract(day FROM report_month) = 1
  );

-- Who saves a report, and what happens when they do. Every figure in it was already approved
-- by two people, and the server works it out (nobody types a number), so it is public at
-- once, stamped with the database clock. Admin or treasurer; a Fund board member may also
-- publish the Fund's. Saved reports are kept exactly as made.
CREATE FUNCTION public.documents_report_rules() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.report_month IS NULL THEN
      RETURN NEW;
    END IF;
    IF NEW.report_month >= date_trunc('month', now() AT TIME ZONE 'America/Dominica')::date THEN
      RAISE EXCEPTION 'A monthly report is made once the month has ended'
        USING ERRCODE = 'check_violation';
    END IF;
    IF public.app_actor_id() IS NOT NULL AND NEW.uploaded_by IS DISTINCT FROM public.app_actor_id() THEN
      RAISE EXCEPTION 'A report is saved by the person who made it'
        USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF NOT public.user_has_any_role(NEW.uploaded_by, ARRAY['admin', 'treasurer']::public.user_role[])
       AND NOT (NEW.report_books = 'fund'
                AND public.user_has_any_role(NEW.uploaded_by, ARRAY['board_member']::public.user_role[])) THEN
      RAISE EXCEPTION 'Only an active admin or treasurer can publish monthly reports'
        USING ERRCODE = 'insufficient_privilege';
    END IF;
    NEW.is_public := true;
    NEW.approved_by := NEW.uploaded_by;
    NEW.approved_at := now();
    RETURN NEW;
  END IF;

  IF (OLD.report_month IS NOT NULL OR (TG_OP = 'UPDATE' AND NEW.report_month IS NOT NULL))
     AND public.app_actor_id() IS NOT NULL THEN
    RAISE EXCEPTION 'A published monthly report is kept as made. Make a new one instead'
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;

CREATE TRIGGER documents_report_rules
  BEFORE INSERT OR UPDATE OR DELETE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.documents_report_rules();

-- Generated reports have their own rules above, so the content editors' check skips them
-- (a treasurer publishes reports but doesn't edit content).
CREATE OR REPLACE FUNCTION public.documents_content_scope() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
  r public.documents;
  v_project uuid;
BEGIN
  FOREACH r IN ARRAY CASE
    WHEN TG_OP = 'INSERT' THEN ARRAY[NEW]
    WHEN TG_OP = 'DELETE' THEN ARRAY[OLD]
    ELSE ARRAY[OLD, NEW]
  END LOOP
    CONTINUE WHEN r.kind IN ('receipt', 'bank_statement') OR r.report_month IS NOT NULL;
    v_project := coalesce(
      r.project_id,
      (SELECT u.project_id FROM public.updates u WHERE u.id = r.update_id)
    );
    IF NOT public.actor_may_edit_content(v_project) THEN
      RAISE EXCEPTION 'Project leads can only change their own projects'
        USING ERRCODE = 'insufficient_privilege';
    END IF;
  END LOOP;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;

REVOKE ALL ON FUNCTION public.documents_report_rules() FROM PUBLIC, anon, authenticated;
